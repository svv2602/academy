// @vitest-environment happy-dom
/** The things of the winter of the Sweet Land (WORLD-31 step 4): where they stand, what they take up, the ground's powder. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { FRIENDS } from './index';
import { FIGURE_AT, HALF_AT, TURN_AT } from './figure';
import { CAROUSEL, FOUNTAIN, HALF, ROOM, SPAWN, TREE_ARCH, ZONES } from './layout';
import { dressSweetWinter } from './winter-look';
import { buildScenery } from './scenery';
import { colliders, groundColor, pathDist } from './terrain';
import { CANES, DRIFTS, SNOWFLAKE, SNOWMAN, buildSweetWinterPack } from './winter-pack';

vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));

const pastila = FRIENDS.find((c) => c.id === 'pastila')!;
const near = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const things = [{ ...SNOWMAN, what: 'snowman' }, ...CANES.map((c, i) => ({ ...c, r: 0.3, what: `cane ${i}` })),
  { ...SNOWFLAKE, r: 0.6, what: 'snowflake' }];
/** The snowflake's task before Pastila (./index.ts): the hinge 2.6 m before her, the valves farther towards the child. */
const ground = { x: pastila.x + Math.sin(pastila.heading) * 3.3, z: pastila.z + Math.cos(pastila.heading) * 3.3 };

describe('the winter of the Sweet Land (WORLD-31)', () => {
  afterEach(() => { colliders.length = 0; });

  it('its things stand on the square: off the ways, the people, the figurine, the task\'s ground and every collider', () => {
    buildScenery(new THREE.Scene());
    const solid = [{ ...pastila, r: 3 }, { ...SPAWN, r: 2.5 }, { ...TREE_ARCH, r: 3 }, { ...FOUNTAIN, r: FOUNTAIN.r + 1 },
      { ...CAROUSEL, r: CAROUSEL.r + 1 }, { ...FIGURE_AT, r: 1.4 }, { ...HALF_AT, r: 1.4 }, { ...TURN_AT, r: 1.4 }, { ...ground, r: 3.3 }];
    for (const t of things) {
      expect(near(t, ZONES.square), t.what).toBeLessThan(16);
      expect(Math.hypot(t.x, t.z), t.what).toBeLessThan(HALF - 3);
      expect(pathDist(t.x, t.z), `${t.what} on a way`).toBeGreaterThan(1.4 + t.r);
      for (const s of solid) if (!(t.what === 'snowflake' && s === solid[0])) expect(near(t, s), `${t.what} at (${s.x}, ${s.z})`).toBeGreaterThan(s.r + t.r - 0.001);
      for (const c of colliders) expect(near(t, c), `${t.what} in a collider at (${c.x}, ${c.z})`).toBeGreaterThan(c.r + t.r * 0.5);
    }
    for (const d of DRIFTS) expect(pathDist(d.x, d.z), 'a drift on a way').toBeGreaterThan(1);
  });

  it('one mesh of its own colours, no snow of the shader on it, within its budget; the snowflake only once made', () => {
    const pack = (made: boolean) => buildSweetWinterPack(new THREE.Scene(), { groundY: () => 0, made });
    const before = pack(false), after = pack(true);
    const tris = (m: THREE.Mesh) => m.geometry.getAttribute('position').count / 3;
    expect(before.name).toBe('winter-pack');
    expect(before.userData.noSnow).toBe(true);
    expect((before.material as THREE.Material).userData.noSnow).toBe(true);
    expect(tris(after)).toBeGreaterThan(tris(before));
    expect(tris(after)).toBeLessThan(8000);
  });

  it('the ground is powdered in the winter: lighter and cooler than the sugar of the other seasons', () => {
    const off = { x: ZONES.square.x - 4, z: ZONES.square.z + 9 };
    expect(pathDist(off.x, off.z)).toBeGreaterThan(2);
    const c = (winter: boolean) => groundColor(off.x, off.z, new THREE.Color(), winter ? 'winter' : 'summer');
    expect(c(true).b).toBeGreaterThan(c(false).b);
    expect(c(true).b).toBeGreaterThan(c(true).r);
  });
});

describe('the powder of the land (./winter-look.ts)', () => {
  it('a thing indoors stays bare, and the same material outdoors still takes the powder', () => {
    const scene = new THREE.Scene(), shared = new THREE.MeshStandardMaterial();
    const chained = () => {};
    shared.onBeforeCompile = chained;
    // the room as ./room.ts builds it: a mesh at the origin, its shape in the land's metres
    const outdoors = new THREE.Mesh(new THREE.BoxGeometry(), shared), indoors = new THREE.Mesh(new THREE.BoxGeometry().translate(ROOM.x, ROOM.y, ROOM.z), shared);
    scene.add(outdoors, indoors);
    dressSweetWinter(scene, new THREE.DirectionalLight(), () => false);
    expect(outdoors.material).toBe(shared);
    expect(shared.customProgramCacheKey()).toContain('snow');
    expect(indoors.material).not.toBe(shared);
    expect((indoors.material as THREE.Material).onBeforeCompile).toBe(chained);
    expect((indoors.material as THREE.Material).customProgramCacheKey()).not.toContain('snow');
  });
});
