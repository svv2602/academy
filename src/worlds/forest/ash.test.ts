// Old Ash (./ash.ts): one mesh painted by its vertices, its face in front where she looks up at it.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ASH_COLOURS, ashGeometry } from './ash';

describe('Old Ash', () => {
  const g = ashGeometry();
  const pos = g.getAttribute('position'), col = g.getAttribute('color');
  it('is one geometry with a colour on every vertex, no uv', () => {
    expect(col.count).toBe(pos.count);
    expect(g.getAttribute('uv')).toBeUndefined();
  });
  it('has pupils and moss on its face, in front of the trunk at a child\'s look up', () => {
    const find = (hex: string) => {
      const c = new THREE.Color(hex), out: THREE.Vector3[] = [];
      for (let i = 0; i < pos.count; i++) if (Math.abs(col.getX(i) - c.r) < 1e-6 && Math.abs(col.getY(i) - c.g) < 1e-6 && Math.abs(col.getZ(i) - c.b) < 1e-6) out.push(new THREE.Vector3().fromBufferAttribute(pos, i));
      return out;
    };
    for (const hex of [ASH_COLOURS.pupil, ASH_COLOURS.moss, ASH_COLOURS.mouth]) {
      const v = find(hex);
      expect(v.length).toBeGreaterThan(0);
      for (const p of v) { expect(p.z).toBeGreaterThan(1); expect(p.y).toBeGreaterThan(1); expect(p.y).toBeLessThan(4.2); }
    }
  });
  it('stands over the forest, the crown up to about 15 m', () => {
    g.computeBoundingBox();
    expect(g.boundingBox!.max.y).toBeGreaterThan(14);
    expect(g.boundingBox!.max.y).toBeLessThan(17.5);
  });
});
