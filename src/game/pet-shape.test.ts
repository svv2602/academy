/**
 * The pets that are figures of our own (./pet-shape.ts, PetSpecies.shape): each species marked `shape` has its figure,
 * of its height, under 800 triangles; its rig has no clips; it is `own` (the shared load leaves it out) and loading it
 * asks for no file.
 */
import { describe, expect, it, vi } from 'vitest';
import { PETS, loadOwnPets, ownPetRigs } from './pets';
import { SHAPES, shapeGeometry, shapeRig } from './pet-shape';
import { BABY_IDS } from './rescued';

describe('the pets of our own figures', () => {
  const shaped = PETS.filter((p) => p.shape);
  it('every one marked `shape` has its figure, own, of its height, under 800 triangles', () => {
    expect(shaped.map((p) => p.id)).toEqual(['khovrashok']);
    for (const p of shaped) {
      expect(SHAPES[p.id], p.id).toBeTruthy();
      expect(p.own).toBe(true);
      const geo = shapeGeometry(p.id, p.height)!;
      geo.computeBoundingBox();
      expect(geo.boundingBox!.max.y - Math.min(0, geo.boundingBox!.min.y)).toBeCloseTo(p.height, 5);
      expect(geo.getAttribute('position').count / 3).toBeLessThan(800);
      expect(shapeRig(p.id, p.height)!.clips.size).toBe(0);
    }
    expect(shapeRig('nobody', 1)).toBeNull();
  });
  it('the babies of the reserve: a figure each, under 800 triangles', () => {
    for (const id of BABY_IDS) expect((shapeGeometry(id, 0.35)?.getAttribute('position').count ?? 1e9) / 3, id).toBeLessThan(800);
  });
  it('a world loads it with no file asked for', async () => {
    const load = vi.fn(), owned: (() => void)[] = [];
    await loadOwnPets('reserve', ['khovrashok'], { own: (f) => owned.push(f) }, load, async () => () => {});
    expect(load).not.toHaveBeenCalled();
    expect(Object.keys(ownPetRigs('reserve'))).toEqual(['khovrashok']);
    for (const f of owned) f();
    expect(ownPetRigs('reserve')).toEqual({});
  });
});
