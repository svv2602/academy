/**
 * The start of the Queen's gift of the amulet (./amulet-gift.ts): the stage is taken once the import of the game's context
 * is here - frames later on a slow machine. Busy by then, the stage refuses: the gift waits for her to be free again and
 * starts then, never stays «started» without playing (the red of the part tree-final on the slow runner, 2026-12-12).
 * Its lines are the pack of the seasons': before the pack is here it does not begin (a line with no text threw in
 * tree-final, 2026-12-13).
 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';

const stage = { busy: true };
vi.mock('../../game/context', () => ({
  createStage: () => ({ busy: () => stage.busy, take: () => {}, release: () => {} }),
}));
vi.mock('../../core/audio', () => ({ speaking: () => false }));
const pack = { here: true };
const owed = { n: 0 };
const lines: string[] = [];
vi.mock('../../game/season-pack', () => ({ seasonsHere: () => pack.here }));

const { createGift } = await import('./amulet-gift');
const { createWorldScope } = await import('../../game/scope');

const settle = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); await new Promise((r) => setTimeout(r, 0)); };

function made() {
  const scene = new THREE.Scene(), hero = { root: new THREE.Group() };
  const g = {
    scene, hero, busy: false, camTask: null, cam: { focus: null },
    sparks: { burst: () => {} }, save: {} as { amulet?: boolean }, persist: () => {},
    heroRig: {}, speech: { line: async (k: string) => { lines.push(k); } },
  };
  const root = new THREE.Group(), model = new THREE.Group(); root.add(model);
  const gift = createGift({ g: g as never, free: () => true, stones: () => {}, given: () => { owed.n++; } }, { rig: { root, model, clips: new Map() } as never, figure: true }, createWorldScope(scene));
  gift.debug.quick(true);
  return gift;
}

describe('the start of the gift of the amulet', () => {
  it('the pack of the seasons not here yet: not begun however long she is free, begun and played once it comes', async () => {
    stage.busy = false;
    pack.here = false;
    const gift = made();
    for (let i = 0; i < 5; i++) { gift.update(1); await settle(); }
    expect(gift.debug.state()).toMatchObject({ phase: 'due', started: false, pack: false, refused: 0 });
    pack.here = true;
    for (let i = 0; i < 20 && gift.debug.state().phase !== 'done'; i++) { gift.update(0.016); await settle(); }
    expect(gift.debug.state()).toMatchObject({ phase: 'done', pack: true });
  });

  it('only the Queen speaks in the scene; the word of the stones is owed, for when she comes up to them', async () => {
    stage.busy = false; pack.here = true; owed.n = 0; lines.length = 0;
    const gift = made();
    for (let i = 0; i < 20 && gift.debug.state().phase !== 'done'; i++) { gift.update(0.016); await settle(); }
    expect(gift.debug.state().phase).toBe('done');
    expect([lines, owed.n]).toEqual([['queen_amulet'], 1]);
  });

  it('a stage busy by the time the import came: refused, then started again once free, and played', async () => {
    stage.busy = true;
    const gift = made();
    gift.update(0.016);
    await settle();
    expect(gift.debug.state()).toMatchObject({ phase: 'due', started: false, refused: 1 });
    stage.busy = false;
    gift.update(0.016);
    await settle();
    for (let i = 0; i < 20 && gift.debug.state().phase !== 'done'; i++) { gift.update(0.016); await settle(); }
    expect(gift.debug.state()).toMatchObject({ phase: 'done', refused: 1 });
  });
});
