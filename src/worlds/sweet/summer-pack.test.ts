// @vitest-environment happy-dom
/** The harvest of the Sweet Land (WORLD-31 step 6): where its sheaves stand and what they take up. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { FRIENDS } from './index';
import { HALF, MILLSTONE, RIVER_HALF, ZONES } from './layout';
import { buildScenery } from './scenery';
import { colliders, pathDist, riverDist } from './terrain';
import { SHEAVES, STOOK, buildSweetSummerPack } from './summer-pack';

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
    expect(tris(after)).toBeLessThan(12000);
  });
});
