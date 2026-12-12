// @vitest-environment happy-dom
/** The harvest of the Sweet Land (WORLD-31 step 6): where its sheaves stand and what they take up. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { FRIENDS } from './index';
import { HALF, MILLSTONE, RIVER_HALF, ZONES } from './layout';
import { buildScenery } from './scenery';
import { colliders, pathDist, riverDist } from './terrain';
import { SHEAVES, STOOK, buildSweetSummerPack } from './summer-pack';
import { BERRIES, BERRIES_R, BLADES, CART, CART_R, PICNIC, PICNIC_R, pinwheelSpots, rotorGeometry, buildPinwheels } from './summer-things';
import { groundFree } from './life';

vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));

const kakao = FRIENDS.find((c) => c.id === 'kakao')!;
const near = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const ahead = (d: number) => ({ x: kakao.x + Math.sin(kakao.heading) * d, z: kakao.z + Math.cos(kakao.heading) * d });
const things = [...SHEAVES.map((t, i) => ({ ...t, r: 0.4, what: `sheaf ${i}` })), { ...STOOK, r: 0.8, what: 'stook' }];

describe('the summer of the Sweet Land (WORLD-31)', () => {
  afterEach(() => { colliders.length = 0; });

  it('its sheaves stand off the ways, the river, the people, the millstone, the task\'s ground and every collider', () => {
    buildScenery(new THREE.Scene());
    const others = FRIENDS.filter((f) => f !== kakao).map((f) => ({ x: f.x, z: f.z, r: 2.5 }));
    const solid = [...others, { ...kakao, r: 1.2 }, { ...MILLSTONE, r: 2 }, { ...ahead(2.9), r: 2.2 }, { ...ahead(6), r: 2 }];
    for (const t of things) {
      expect(near(t, ZONES.mill), t.what).toBeLessThan(16);
      expect(Math.hypot(t.x, t.z), t.what).toBeLessThan(HALF - 3);
      expect(pathDist(t.x, t.z), `${t.what} on a way`).toBeGreaterThan(1 + t.r * 0.5);
      expect(riverDist(t.x, t.z), `${t.what} in the river`).toBeGreaterThan(RIVER_HALF + t.r);
      for (const s of solid) expect(near(t, s), `${t.what} at (${s.x.toFixed(1)}, ${s.z.toFixed(1)})`).toBeGreaterThan(s.r + t.r - 0.001);
      for (const c of colliders) expect(near(t, c), `${t.what} in a collider at (${c.x}, ${c.z})`).toBeGreaterThan(c.r + t.r * 0.5);
    }
  });

  it('one mesh of its own colours within its budget; the stook only once made', () => {
    const pack = (made: boolean) => buildSweetSummerPack(new THREE.Scene(), { groundY: () => 0, made });
    const before = pack(false), after = pack(true);
    const tris = (m: THREE.Mesh) => m.geometry.getAttribute('position').count / 3;
    expect(before.name).toBe('summer-pack');
    expect((before.material as THREE.Material).userData.noSnow).toBe(true);
    expect(tris(after)).toBeGreaterThan(tris(before));
    expect(tris(after)).toBeLessThan(14000);
  });

  it('the summer details lie whole on free ground, clear of the sheaves and the people', () => {
    buildScenery(new THREE.Scene());
    const solid = [...colliders, ...FRIENDS.map((f) => ({ x: f.x, z: f.z, r: 2.5 })), { ...MILLSTONE, r: 2 }, ...things.map((t) => ({ x: t.x, z: t.z, r: t.r }))];
    for (const [what, t, r] of [...BERRIES.map((b, i) => [`bed ${i}`, b, BERRIES_R] as const), ['cart', CART, CART_R] as const, ['picnic', PICNIC, PICNIC_R] as const]) {
      for (let i = 0; i < 8; i++) expect(groundFree(t.x + Math.cos(i * 0.785) * r, t.z + Math.sin(i * 0.785) * r, solid), what).toBe(true);
    }
  });

  it('a dozen pinwheels and more off the ways, five blades each, turning', () => {
    buildScenery(new THREE.Scene());
    const spots = pinwheelSpots(colliders);
    expect(spots.length).toBeGreaterThanOrEqual(12);
    for (const s of spots) expect(pathDist(s.x, s.z)).toBeGreaterThan(1.1);
    expect(rotorGeometry().getAttribute('position').count).toBe(BLADES * 3);
    const wheels = buildPinwheels(new THREE.Scene(), spots, () => 0);
    const a = new THREE.Matrix4(), b = new THREE.Matrix4();
    wheels.mesh.getMatrixAt(0, a);
    wheels.update(0.5);
    wheels.mesh.getMatrixAt(0, b);
    expect(a.equals(b)).toBe(false);
  });
});
