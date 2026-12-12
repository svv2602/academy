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

describe('the things of the spring, the summer and the autumn (./season-pack.ts)', () => {
  it('one mesh a season, of vertex colours, no snow, no shadow cast; none in the winter (its own pack)', async () => {
    const { buildSeasonThings, EGGS } = await import('./season-pack');
    const { reserved } = await import('./scenery');
    for (const s of ['spring', 'summer', 'autumn']) {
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
    expect(buildSeasonThings(new THREE.Scene(), 'winter', () => 0)).toBeNull();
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

describe('the summer of its own of the first world (the customer 2026-12-12 «можно менять лето»)', () => {
  const reddish = (c: THREE.Color) => { const h = c.getHSL({ h: 0, s: 0, l: 0 }); return (h.h < 0.05 || h.h > 0.93) && h.s > 0.35 && h.l > 0.2; };

  it('the daisies and the cornflowers: none of their colours red, a colour of their vertices each', async () => {
    const { SUMMER_FLOWERS, daisyGeo, cornflowerGeo } = await import('./summer-flowers');
    for (const c of Object.values(SUMMER_FLOWERS)) expect(reddish(new THREE.Color(c)), c).toBe(false);
    for (const geo of [daisyGeo(), cornflowerGeo()]) {
      expect(geo.getAttribute('color')).toBeTruthy();
      expect(geo.getAttribute('position').count / 3).toBeLessThan(600);   // a flower of the meadow drawn by the hundred
    }
    // the cream of the daisy under the bloom's threshold lit (a near-white blurs at q2)
    const d = new THREE.Color(SUMMER_FLOWERS.daisy);
    expect(Math.max(d.r, d.g, d.b)).toBeLessThan(0.85);
  });

  it('the clumps of daisies and clover are laid, most of them clear of the tasks, the finds and the path', async () => {
    const { CLOVER_AT } = await import('./season-pack');
    const { reserved } = await import('./scenery');
    const laid = CLOVER_AT.filter(([x, z]) => !reserved(x, z, 0.9));
    expect(laid.length).toBeGreaterThanOrEqual(3);
    // in the summer's pack, and only in it (once they stood in the spring's by mistake)
    const { buildSeasonThings } = await import('./season-pack');
    const near = (s: string) => {
      const p = buildSeasonThings(new THREE.Scene(), s, () => 0)!.geometry.getAttribute('position');
      return laid.map(([x, z]) => { let k = 0; for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i) - x, p.getZ(i) - z) < 0.6) k++; return k; });
    };
    for (const k of near('summer')) expect(k).toBeGreaterThan(100);
    expect(near('spring').every((k) => k === 0)).toBe(true);
  });

  it('the summer\'s pack has no red in it: Pip\'s flowers stay the only red of the meadow', async () => {
    const { buildSeasonThings } = await import('./season-pack');
    const mesh = buildSeasonThings(new THREE.Scene(), 'summer', () => 0)!;
    const col = mesh.geometry.getAttribute('color'), c = new THREE.Color();
    const red = new Set<string>();
    for (let i = 0; i < col.count; i++) { c.fromBufferAttribute(col, i); if (reddish(c)) red.add(c.getHexString()); }
    expect([...red]).toEqual([]);
  });

  it('the grass of the summer is its own: deeper than the summer of before, other than the spring\'s', () => {
    const at = (x: number, z: number, s: 'summer' | 'spring') => groundColor(x, z, new THREE.Color(), false, s);
    for (const [x, z] of [[20, 25], [-30, 10], [12, -35]] as const) {
      const su = at(x, z, 'summer');
      expect(su.getHex()).not.toBe(at(x, z, 'spring').getHex());
      // the summer's green is fuller than the spring's young one: less blue and red against its green
      expect(su.g - Math.max(su.r, su.b)).toBeGreaterThan(0);
    }
  });
});

describe('the dragonflies over the pond in the summer (./dragonflies.ts)', () => {
  it('one mesh of its own material over the pond: no shadow, never hit by a ray, a single draw call', async () => {
    const { buildDragonflies, DRAGONFLIES } = await import('./dragonflies');
    const { POND } = await import('./terrain');
    const scene = new THREE.Scene();
    const mesh = buildDragonflies(scene, () => new THREE.Vector3());
    expect(scene.children).toEqual([mesh]);
    expect(mesh.name).toBe('dragonflies');
    expect(mesh.castShadow).toBe(false);
    expect(mesh.receiveShadow).toBe(false);
    expect(Array.isArray(mesh.material)).toBe(false);
    const hits: THREE.Intersection[] = [];
    const ray = new THREE.Raycaster(new THREE.Vector3(POND.x, 10, POND.z), new THREE.Vector3(0, -1, 0));
    mesh.raycast(ray, hits);
    expect(hits).toEqual([]);
    // each of them marked by its id, the wings by their side; the shape is the pond's
    const id = mesh.geometry.getAttribute('aId'), wing = mesh.geometry.getAttribute('aWing');
    expect(new Set(Array.from(id.array)).size).toBe(DRAGONFLIES);
    expect(new Set(Array.from(wing.array))).toEqual(new Set([-1, 0, 1]));
    expect(mesh.geometry.boundingSphere!.center.x).toBeCloseTo(POND.x);
    // with no lily pads in the scene, they hover over a ring of the water
    const { STOPS } = await import('./dragonflies');
    const stops = mesh.userData.stops as THREE.Vector3[];
    expect(stops.length).toBe(STOPS);
    for (const p of stops) expect(Math.hypot(p.x - POND.x, p.z - POND.z)).toBeLessThan(POND.r);
    // see-through wings by the vertices' alpha in the one material, the body whole
    const col = mesh.geometry.getAttribute('color');
    expect(col.itemSize).toBe(4);
    const alphas = new Set<number>(); for (let i = 0; i < col.count; i++) alphas.add(+col.getW(i).toFixed(2));
    expect([...alphas].sort()).toEqual([0.68, 0.85, 1]);
    expect((mesh.material as THREE.Material).transparent).toBe(true);
    expect(mesh.geometry.index ? mesh.geometry.index.count / 3 : mesh.geometry.getAttribute('position').count / 3).toBeLessThan(1500);
  });
});
