/** The fireflies of the forest (./fireflies.ts): where they float, one draw for all of them, moving. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FLY_DAY, FLY_HIGH, FLY_LOW, FLY_NEAR, FLY_PULSE, FLY_R, buildFireflies, placeFlies } from './fireflies';
import { uDusk, uNight } from '../../game/daytime';
import { ZONES } from './layout';

describe('the fireflies of the forest', () => {
  it('float over her head, round every glade and along the paths; the owl\'s glade blue', () => {
    const flies = placeFlies();
    expect(flies.length).toBeGreaterThan(80);
    for (const f of flies) { expect(f.y).toBeGreaterThanOrEqual(FLY_LOW); expect(f.y).toBeLessThanOrEqual(FLY_HIGH); }
    const blue = flies.filter((f) => f.blue);
    expect(blue.length).toBeGreaterThanOrEqual(14);
    for (const f of blue) expect(Math.hypot(f.x - ZONES.owl.x, f.z - ZONES.owl.z)).toBeLessThan(8);
    expect(placeFlies()).toEqual(flies);
  });

  it('are one instanced mesh with no shadow, and they move', () => {
    const scene = new THREE.Scene(), f = buildFireflies(scene);
    expect(scene.children.filter((o) => o.name === 'fireflies')).toHaveLength(1);
    expect(f.mesh.castShadow).toBe(false);
    const a = new THREE.Matrix4(), b = new THREE.Matrix4();
    f.mesh.getMatrixAt(0, a); f.update(1.3); f.mesh.getMatrixAt(0, b);
    expect(a.equals(b)).toBe(false);
  });

  it('none is drawn by the lens: nearer than FLY_NEAR[0] it has no size, from FLY_NEAR[1] its own', () => {
    const scene = new THREE.Scene(), f = buildFireflies(scene), m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    const at = (i: number) => { f.mesh.getMatrixAt(i, m); m.decompose(p, q, s); return { p: p.clone(), s: m.getMaxScaleOnAxis() }; };
    f.update(2);
    const own = at(0);
    // the camera on the firefly: gone
    f.update(2, own.p.clone());
    expect(at(0).s).toBe(0);
    // the camera just past the far edge: its own size again
    f.update(2, own.p.clone().add(new THREE.Vector3(0, 0, FLY_NEAR[1] + 0.01)));
    expect(at(0).s).toBeCloseTo(own.s);
    // between: smaller than its own
    f.update(2, own.p.clone().add(new THREE.Vector3(0, 0, (FLY_NEAR[0] + FLY_NEAR[1]) / 2)));
    expect(at(0).s).toBeGreaterThan(0);
    expect(at(0).s).toBeLessThan(own.s);
  });

  it('by day are a spark (at most 5 cm across), at the evening and the night their own size', () => {
    const scene = new THREE.Scene(), f = buildFireflies(scene), m = new THREE.Matrix4();
    const size = () => { f.update(2); f.mesh.getMatrixAt(0, m); return m.getMaxScaleOnAxis(); };
    try {
      uDusk.value = 0; uNight.value = 0;
      const day = size();
      expect(2 * FLY_R * FLY_PULSE * FLY_DAY).toBeLessThanOrEqual(0.05);
      uDusk.value = 1;
      expect(size()).toBeCloseTo(day / FLY_DAY);
      uDusk.value = 0; uNight.value = 1;
      expect(size()).toBeCloseTo(day / FLY_DAY);
    } finally { uDusk.value = 0; uNight.value = 0; }
  });
});
