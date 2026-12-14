import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { DAD_HEIGHT, loadParents, MOM_HEIGHT, PARENT_CLIPS } from './parents';

describe('parents of the glade', () => {
  it('gives mom and dad standing on 0 up to their height, a hand inside each', async () => {
    const { mom, dad } = await loadParents();
    for (const [p, h] of [[mom, MOM_HEIGHT], [dad, DAD_HEIGHT]] as const) {
      expect(p.height).toBe(h);
      const box = new THREE.Box3().setFromObject(p.object);
      expect(box.min.y).toBeCloseTo(0, 2);
      expect(box.max.y).toBeCloseTo(h, 2);
      let inside = false; p.object.traverse((o) => { if (o === p.hand) inside = true; });
      expect(inside).toBe(true);
    }
    expect(mom.object).not.toBe(dad.object);
  });
  it('plays every clip, once or looping, and resolves', async () => {
    const { mom } = await loadParents();
    for (const c of PARENT_CLIPS) { await mom.play(c); await mom.play(c, { once: true }); }
    mom.update(0.016);
  });
});
