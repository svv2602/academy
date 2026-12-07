import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { PLANTS, PLANT_SHAPES, WORLD_PLANT, WORLD_PLANTS, plantGeometry, plantShape } from './plants';

describe('what grows in the beds', () => {
  it('three steps: a sprout and a bush shared by every plant, the ripe step each plant\'s own', () => {
    for (const p of PLANTS) expect([0, 1, 2].map((s) => plantShape(p, s as 0 | 1 | 2))).toEqual(['sprout', 'bush', p]);
    expect(PLANTS).toEqual(['carrot', 'pumpkin', 'sunflower', 'strawberry', 'raspberry', 'blueberry', 'watermelon', 'cottoncandy', 'starflower']);
  });
  it('each world has its own plant (the customer\'s «да, делаем после публикации», 2026-12-07)', () => {
    expect(WORLD_PLANT).toEqual({ fairy: 'raspberry', forest: 'blueberry', sea: 'watermelon', sweet: 'cottoncandy', sky: 'starflower' });
    expect(new Set(Object.values(WORLD_PLANT))).toEqual(new Set(WORLD_PLANTS));
  });
  it('each shape within its bed of one metre, over its earth, coloured by vertex, at most 400 triangles', () => {
    for (const s of [...PLANT_SHAPES, ...WORLD_PLANTS]) {
      const g = plantGeometry(s);
      g.computeBoundingBox();
      const b = g.boundingBox!;
      expect(b.min.y, s).toBeGreaterThanOrEqual(0.05);
      expect(Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z), s).toBeLessThanOrEqual(0.5);
      expect(g.getAttribute('color'), s).toBeTruthy();
      expect(g.getAttribute('position').count / 3, s).toBeLessThanOrEqual(400);
    }
  });
  it('grows: the bush taller than the sprout, the sunflower the tallest when ripe', () => {
    const top = (s: (typeof PLANT_SHAPES)[number]) => new THREE.Box3().setFromBufferAttribute(plantGeometry(s).getAttribute('position') as THREE.BufferAttribute).max.y;
    expect(top('bush')).toBeGreaterThan(top('sprout'));
    expect(top('sunflower')).toBeGreaterThan(Math.max(top('carrot'), top('pumpkin'), top('strawberry'), top('bush')));
  });
});
