/**
 * The pets of the worlds on «Моя галявина» (PLAY-66, ./pets-here.ts, ./pet-homes.ts): each species has its place, off the
 * plot, the wicket and its way, the guests' places and each other's, trees and the meadow's edge; the pets found live
 * there but the one walking after her; a pet is its world's model when that world is in the cache (the core's always),
 * else a figure of our own; a tap is its joy and writes nothing.
 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Rig } from '../../core/assets';
import { PETS } from '../../game/pets';
import { kept } from './layout';
import { placeTrees } from './look';
import { PET_HOMES, homeProblems } from './pet-homes';
import { createGladePets, gladePetModels, petFigure, residents } from './pets-here';

vi.mock('../../core/audio', () => ({ sfx: () => {} }));

describe('the pets of the worlds on the glade (PLAY-66)', () => {
  it('every species has a place of its own, clear of the plot, the wicket, its way, the guests, each other and the edge', () => {
    for (const p of PETS) expect(PET_HOMES[p.id], p.id).toBeDefined();
    expect(homeProblems()).toEqual([]);
    // and clear of the trees standing on the meadow
    const { trees } = placeTrees(kept);
    for (const [id, h] of Object.entries(PET_HOMES)) for (const t of trees) if (t.near) expect(Math.hypot(t.x - h.x, t.z - h.z), id).toBeGreaterThan(2);
  });

  it('the pets found live here, but the one walking after her', () => {
    expect(residents([], null)).toEqual([]);
    expect(residents(['pushok', 'fawn'], null)).toEqual(['fawn', 'pushok']);
    expect(residents(['pushok', 'fawn', 'owlet'], 'fawn')).toEqual(['owlet', 'pushok']);
    expect(residents(['fawn', 'nobody'], null)).toEqual(['fawn']);
  });

  it('a pet is its world\'s model when the world is in the cache, the core\'s always; else a figure', async () => {
    const asked: string[] = [];
    const looks = await gladePetModels(['fawn', 'owlet', 'pushok', 'zheleyka'], {
      status: async (w) => (w === 'forest' ? 'ready' : w === 'sky' ? 'partial' : 'none'),
      load: async (path) => { asked.push(path); if (path.startsWith('sweet/')) throw new Error('no file'); return fakeRig(); },
    });
    expect(Object.fromEntries(Object.entries(looks).map(([k, v]) => [k, v.kind]))).toEqual({ fawn: 'model', owlet: 'model', pushok: 'figure', zheleyka: 'figure' });
    // the sky's not whole in the cache: its file is not even asked for
    expect(asked.sort()).toEqual(['animals_pack/Deer', 'forest/owlet']);
  });

  it('every species has a figure: one light geometry a colour a vertex, its height the species\'', () => {
    for (const p of PETS) {
      const g = petFigure(p.id, p.height);
      g.computeBoundingBox();
      expect(g.boundingBox!.max.y - Math.min(0, g.boundingBox!.min.y), p.id).toBeCloseTo(p.height, 5);
      expect(g.getAttribute('color')).toBeDefined();
      expect(g.getAttribute('position').count / 3, p.id).toBeLessThan(1500);
    }
  });

  it('in the scene: those living here at their places, the follower not among them; a tap is a hop of joy and writes nothing', () => {
    const scene = new THREE.Scene(), burst = vi.fn();
    const save = { pets: ['fawn', 'owlet', 'pushok'], pet: 'fawn', worlds: {} } as Record<string, unknown>;
    const g = {
      scene, save, busy: false, touch: true, pets: { follower: {} }, hero: { root: { position: new THREE.Vector3(0, 0, 6.5) } },
      sparks: { burst }, above: (p: THREE.Vector3, h: number) => p.clone().setY(p.y + h), ws: { flags: {} },
    } as unknown as Parameters<typeof createGladePets>[0];
    const ends: (() => void)[] = [];
    const scope = { own: (f: () => void) => { ends.push(f); } } as unknown as Parameters<typeof createGladePets>[1];
    const pets = createGladePets(g, scope, { fawn: { kind: 'figure' }, owlet: { kind: 'figure' }, pushok: { kind: 'figure' } }, () => 0);
    const before = JSON.stringify(save);
    expect(pets.levers.list().map((p) => p.id)).toEqual(['owlet', 'pushok']);
    for (const p of pets.levers.list()) expect(p.at).toEqual(p.home);
    for (let i = 0; i < 400; i++) pets.update(0.05);
    for (const p of pets.levers.list()) expect(Math.hypot(p.at[0] - p.home[0], p.at[1] - p.home[1])).toBeLessThan(0.85);
    // a tap right on the owlet: its joy
    const owl = scene.getObjectByName('glade-pet:owlet')!;
    expect(pets.tap((p) => (Math.hypot(p.x - owl.position.x, p.z - owl.position.z) < 0.01 ? 5 : 999))).toBe(true);
    expect(burst).toHaveBeenCalledTimes(1);
    expect(pets.levers.list().find((p) => p.id === 'owlet')!.joys).toBe(1);
    expect(pets.tap(() => 999)).toBe(false);
    expect(JSON.stringify(save)).toBe(before);
    // another choice in the book: the fawn comes to live here, the owlet walks after her
    save.pet = 'owlet';
    pets.update(0.05);
    expect(pets.levers.list().map((p) => p.id).sort()).toEqual(['fawn', 'pushok']);
    for (const e of ends) e();
    expect(scene.children.filter((o) => o.name.startsWith('glade-pet:'))).toEqual([]);
  });
});

function fakeRig(): Rig {
  const root = new THREE.Group(), model = new THREE.Group();
  root.add(model);
  return { root, model, clips: new Map() } as unknown as Rig;
}
