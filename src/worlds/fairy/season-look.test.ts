// The spring and the autumn of the first world (WORLD-31 part b): which trees take the season's leaves, and the grass.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { NEAR_TREES, SPRUCES, UNDERGROWTH_LEAF } from './scenery';
import { groundColor } from './terrain';
import { READY } from '../../game/season';

describe('the spring and the autumn of the first world', () => {
  it('the spruces of the near trees are exactly the pines: they keep their green', () => {
    const pines = NEAR_TREES.flatMap(([n], i) => (n.startsWith('Pine') ? [i] : []));
    expect(pines.length).toBeGreaterThan(0);
    expect([...SPRUCES].sort()).toEqual(pines);
    expect(SPRUCES.size).toBeLessThan(NEAR_TREES.length);
    expect(UNDERGROWTH_LEAF).toBeGreaterThan(0);
    expect(UNDERGROWTH_LEAF).toBeLessThan(1);
  });

  it('the grass is fresher in the spring and golder in the autumn; the path and the pond stay as in the summer', () => {
    const at = (x: number, z: number, s: 'summer' | 'spring' | 'autumn') => groundColor(x, z, new THREE.Color(), false, s);
    const meadow = [[20, 25], [-30, 10], [12, -35]] as const;
    for (const [x, z] of meadow) {
      const su = at(x, z, 'summer'), sp = at(x, z, 'spring'), au = at(x, z, 'autumn');
      expect(sp.getHex()).not.toBe(su.getHex());
      // the autumn's grass: more red in it than the summer's, the green of it gone toward gold
      expect(au.r).toBeGreaterThan(su.r);
      expect(au.g - au.r).toBeLessThan(su.g - su.r);
    }
    // the winter is its own: a season passed with it changes nothing
    expect(groundColor(20, 25, new THREE.Color(), true, 'autumn').getHex()).toBe(groundColor(20, 25, new THREE.Color(), true, 'summer').getHex());
  });

  it('the first world is made for the spring and the autumn', () => {
    expect(READY.fairy).toEqual(expect.arrayContaining(['winter', 'spring', 'autumn']));
  });
});

describe('the things of the spring and the autumn (./season-pack.ts)', () => {
  it('one mesh a season, of vertex colours, no snow, no shadow cast; none in the summer and the winter', async () => {
    const { buildSeasonThings, EGGS } = await import('./season-pack');
    const { reserved } = await import('./scenery');
    for (const s of ['spring', 'autumn']) {
      const scene = new THREE.Scene();
      const mesh = buildSeasonThings(scene, s, () => 0)!;
      expect(scene.children).toEqual([mesh]);
      expect(mesh.name).toBe(`${s}-pack`);
      expect(mesh.castShadow).toBe(false);
      expect(mesh.userData.noSnow).toBe(true);
      expect(mesh.geometry.getAttribute('color')).toBeTruthy();
      const tris = mesh.geometry.getAttribute('position').count / 3;
      expect(tris).toBeLessThan(5000); // docs/worlds/seasons.md: a season's pack ≤ 5 thousand triangles
      // nothing of it on the path, the pond, the castle or the places of the tasks
      mesh.geometry.computeBoundingBox();
      const pos = mesh.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i += 9) expect(reserved(pos.getX(i), pos.getZ(i), 0), `${s} ${pos.getX(i).toFixed(1)},${pos.getZ(i).toFixed(1)}`).toBe(false);
    }
    expect(EGGS.length).toBeGreaterThanOrEqual(5);
    const { SPOTS } = await import('./season-pack');
    expect(SPOTS.length).toBeGreaterThanOrEqual(3);
    for (const s of ['summer', 'winter']) expect(buildSeasonThings(new THREE.Scene(), s, () => 0)).toBeNull();
  });
});

describe('the tulips of the spring meadow (./tulips.ts)', () => {
  it('none of them is red: the red flowers of Pip\'s command stay the only red of the meadow', async () => {
    const { TULIPS, tulipGeo } = await import('./tulips');
    for (const c of Object.values(TULIPS)) {
      const hsl = new THREE.Color(c).getHSL({ h: 0, s: 0, l: 0 });
      expect(hsl.h > 0.05 && hsl.h < 0.95, c).toBe(true);
      expect(tulipGeo(c).getAttribute('color')).toBeTruthy();
    }
  });
});
