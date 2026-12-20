import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { THINGS, thingGeometry, thingsGeometry } from './errand-things';

describe('the things of the errands (src/game/errand-things.ts)', () => {
  it.each(THINGS)('%s: one geometry of position, normal and colour, on the ground, seen and held (0.15-0.6 m)', (id) => {
    const g = thingGeometry(id)!;
    expect(g).not.toBeNull();
    expect(Object.keys(g.attributes).sort()).toEqual(['color', 'normal', 'position']);
    g.computeBoundingBox();
    const b = g.boundingBox!, size = b.getSize(new THREE.Vector3());
    expect(b.min.y).toBeGreaterThanOrEqual(-0.03);
    expect(Math.max(size.x, size.y, size.z)).toBeGreaterThan(0.15);
    expect(Math.max(size.x, size.y, size.z)).toBeLessThan(0.6);
    expect(g.getAttribute('position').count).toBeLessThan(3000);
  });
  it('copies stand where they are put; none - an empty geometry; an unknown name - none', () => {
    const g = thingsGeometry('nut', [{ x: 5, y: 1, z: 0 }, { x: -5, y: 1, z: 0 }]);
    g.computeBoundingBox();
    expect(g.boundingBox!.min.x).toBeLessThan(-4.5);
    expect(g.boundingBox!.max.x).toBeGreaterThan(4.5);
    expect(thingsGeometry('nut', []).getAttribute('position')).toBeUndefined();
    expect(thingGeometry('dragon')).toBeNull();
  });
});
