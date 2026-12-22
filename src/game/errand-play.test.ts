// @vitest-environment happy-dom
/**
 * Where today's errand leads (./errand-play.ts `invite`): the picture left undone - what wakes the next arch - comes
 * first, so the errand takes no sparkles until it is set; it waits by its asker all the same, and in a world with no
 * arch after it it leads as ever.
 */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('../core/audio', () => ({ sfx: {}, speaking: () => false }));
import { defaultSave, worldState } from '../core/save';
import { knowWorlds, knownWorlds, type ArtifactWorld } from './artifacts';
import type { Game } from './context';
import { createErrands } from './errand-play';
import type { ErrandDef } from './errand-rule';
import type { SpokenKey } from '../ui/strings';

const before = knownWorlds();
afterEach(() => knowWorlds(before));
const collect = { items: [{ kind: 'piece' as const }], picture: { image: 'p', cols: 1, rows: 1 } };
const WORLDS: ArtifactWorld[] = [{ id: 'a', shelf: 0, collect }, { id: 'b', shelf: 1, collect }, { id: 'hub' }];
const LIST = [{ id: 'e', kind: 'bring', from: 'fox', place: { x: 1, z: 1 }, thing: 'none', ask: 'free', thanks: 'free' }] as unknown as ErrandDef<SpokenKey>[];

function errands(id: string) {
  knowWorlds(WORLDS);
  const save = defaultSave(), ws = worldState(save, id), fox = new THREE.Vector3(5, 0, 5);
  ws.final = true;
  const g = { worldId: id, save, ws, busy: false, scene: new THREE.Scene(), groundY: () => 0, speech: {}, persist: () => {} };
  const scope = { own: () => {} };
  const e = createErrands(g as unknown as Game, scope as never, { list: LIST, final: () => ws.final, at: () => fox, emoji: () => '' });
  return { e, save, ws, fox };
}

describe('the errand of the day and the picture (src/game/errand-play.ts)', () => {
  it('the picture not set: due, but it leads nowhere; set - to its asker', () => {
    const { e, ws, fox } = errands('a');
    expect(e.debug.state().due).toBe('e');
    expect(e.debug.where().asker).toEqual({ x: 5, z: 5 });
    expect(e.invite()).toBeNull();
    ws.flags.easel = true;
    expect(e.invite()).toBe(fox);
  });
  it('no arch waits for the picture - the free pass, the last world: to its asker', () => {
    const pass = errands('a'); pass.save.freeArches = true;
    expect(pass.e.invite()).toBe(pass.fox);
    const last = errands('b');
    expect(last.e.invite()).toBe(last.fox);
  });
});
