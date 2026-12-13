// @vitest-environment happy-dom
// The save of the sea done (tools/e2e-saves.mjs SEA_SAVES.done) against the sea itself: its chains, its marks, its
// magic. A file of its own: the sea's module needs a document (happy-dom), the saves of the first world do not.
import { CHAINS_FLAG } from '../src/game/chains';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultWorld, loadSave } from '../src/core/save';
import { PET_FLAG } from '../src/game/pets';
import { FRIENDS as SEA_FRIENDS, ONCE as SEA_ONCE, PEARLS } from '../src/worlds/sea/index';
import { seaMagicOf } from '../src/worlds/sea/magic';
import { GROTTO_FLAG, SEA_SECRETS } from '../src/worlds/sea/secrets';
import { SEA_STORIES } from '../src/worlds/sea/story';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SEA_CHAINS, SEA_DONE_FLAGS, SEA_PET, SEA_SAVES, WORLD_DONE } from './e2e-saves.mjs';

// the sea's module draws a glow on a canvas when it loads; happy-dom has none (as src/worlds/sea/voice.test.ts)
vi.mock('../src/game/fx', () => ({ glowTex: null, Sparks: class {} }));

const keys = (o) => Object.keys(o).sort();
beforeEach(() => { localStorage.clear(); });
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });
const storage = { getItem: (k) => localStorage.getItem(k), setItem: (k, v) => localStorage.setItem(k, v) };

describe('tools/e2e-saves.mjs: the sea done (SEA_SAVES.done)', () => {
  it('is read by loadSave() as it is, beside the first world done', () => {
    const stored = SEA_SAVES.done();
    storage.setItem('amw-save', JSON.stringify(stored));
    const s = loadSave();
    expect(storage.getItem('amw-save-damaged')).toBeNull();
    expect(keys(stored.worlds)).toEqual(['fairy', 'sea']);
    expect(keys(stored.worlds.sea)).toEqual(keys(defaultWorld()));
    expect(s).toEqual(stored);
    expect(s.worlds.fairy.final).toBe(true);
  });

  it('has the chains of the sea, every one finished, and the Pearl restored: the sea at magic 1', () => {
    expect(SEA_CHAINS).toEqual(Object.fromEntries(SEA_FRIENDS.map((c) => [c.id, c.steps.length])));
    const sea = SEA_SAVES.done().worlds.sea;
    expect(sea.final).toBe(true);
    expect(seaMagicOf(sea, SEA_FRIENDS)).toBe(1);
  });

  it('has every mark of the sea done: the pearls and their hints, the tour, both cut-scenes, the five secrets, the cat\'s first lines', () => {
    const marks = [CHAINS_FLAG, ...PEARLS.flatMap((p) => [p.hint, p.flag]), 'toured', ...SEA_STORIES.map((x) => x.id), ...SEA_SECRETS, ...Object.values(SEA_ONCE)];
    expect([...SEA_DONE_FLAGS].sort()).toEqual([...marks].sort());
    expect(Object.keys(SEA_SAVES.done().worlds.sea.flags).sort()).toEqual([...marks].sort());
  });
});

describe('tools/e2e-saves.mjs: the sea done for its episodes (WORLD_DONE.sea, the part "episodes" of tools/worlds.mjs)', () => {
  it('is the sea done, its pet found, with its grotto not found: Iskorka\'s lead to it (PLAY-58) is due at once, nothing else changed', () => {
    const sea = WORLD_DONE.sea().worlds.sea, done = SEA_SAVES.done().worlds.sea;
    expect(sea.quests).toEqual(SEA_CHAINS);
    expect(sea.final).toBe(true);
    expect(sea.flags[GROTTO_FLAG]).toBeUndefined();
    expect(Object.keys(sea.flags).sort()).toEqual([...SEA_DONE_FLAGS.filter((f) => f !== GROTTO_FLAG), PET_FLAG].sort());
    const { [PET_FLAG]: pet, ...rest } = sea.flags;
    expect(pet).toBe(true);
    expect({ ...sea, flags: { ...rest, [GROTTO_FLAG]: true } }).toEqual(done);
  });

  it('whole, for the part of the seasons: the grotto found too - every mark of the sea done, its pet found', () => {
    const whole = WORLD_DONE.sea({ whole: true }).worlds.sea;
    expect(Object.keys(whole.flags).sort()).toEqual([...SEA_DONE_FLAGS, PET_FLAG].sort());
    // and the pass asks it for the seasons only: the episodes keep the grotto for Iskorka's lead
    const shot = readFileSync('tools/shot.mjs', 'utf8');
    expect(shot).toContain("WORLD_DONE[worldId]({ mute, whole: worldOnly === 'seasons' })");
  });

  it('has the sea\'s pet found (the item "pet" of its description is done)', () => {
    expect(readFileSync(join(__dirname, '..', 'src/worlds/sea/index.ts'), 'utf8')).toContain(`pet: { species: '${SEA_PET}'`);
    expect(WORLD_DONE.sea().pets).toContain(SEA_PET);
  });

  it('is read by loadSave() as it is; mute - the voice volume 0', () => {
    const stored = WORLD_DONE.sea();
    storage.setItem('amw-save', JSON.stringify(stored));
    expect(loadSave()).toEqual(stored);
    expect(storage.getItem('amw-save-damaged')).toBeNull();
    expect(WORLD_DONE.sea({ mute: true }).vol.voice).toBe(0);
  });
});
