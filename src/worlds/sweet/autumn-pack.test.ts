// @vitest-environment happy-dom
/** The fair of the Sweet Land (WORLD-31 step 7): where its things stand, what they take up, the ground's caramel. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { FRIENDS } from './index';
import { FIGURE_AT, HALF_AT, TURN_AT } from './figure';
import { CAROUSEL, FOUNTAIN, HALF, SPAWN, TREE_ARCH, ZONES } from './layout';
import { buildScenery } from './scenery';
import { colliders, groundColor, pathDist } from './terrain';
import { SCALES_AT } from './layout';
import { BALLOONS, CAKE, FLAGS, PRIZE, PUMPKINS, buildSweetAutumnPack } from './autumn-pack';

vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));

const tyanuchka = FRIENDS.find((c) => c.id === 'tyanuchka')!;
const near = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const things = [
  ...FLAGS.flatMap(([a, b], i) => [{ ...a, r: 0.15, what: `pole ${i}a` }, { ...b, r: 0.15, what: `pole ${i}b` }]),
  ...BALLOONS.map((t, i) => ({ ...t, r: 0.6, what: `balloons ${i}` })), ...PUMPKINS.map((t, i) => ({ ...t, r: 0.7, what: `pumpkins ${i}` })),
  { ...CAKE, r: 1.35, what: 'cake' }, { ...PRIZE, r: 0.9, what: 'prize' },
];

describe('the autumn of the Sweet Land (WORLD-31)', () => {
  afterEach(() => { colliders.length = 0; });

  it('its things stand off the ways, the people, the scales and every collider', () => {
    buildScenery(new THREE.Scene());
    const others = FRIENDS.filter((f) => f !== tyanuchka).map((f) => ({ x: f.x, z: f.z, r: 2.5 }));
    const solid = [...others, { ...tyanuchka, r: 1.4 }, { ...SPAWN, r: 2.5 }, { ...TREE_ARCH, r: 3 }, { ...FOUNTAIN, r: FOUNTAIN.r + 1 },
      { ...CAROUSEL, r: CAROUSEL.r + 1 }, { ...FIGURE_AT, r: 1.4 }, { ...HALF_AT, r: 1.4 }, { ...TURN_AT, r: 1.4 }, { ...SCALES_AT, r: 3 }];
    for (const t of things) {
      expect(Math.min(near(t, ZONES.square), near(t, ZONES.market)), t.what).toBeLessThan(16);
      expect(Math.hypot(t.x, t.z), t.what).toBeLessThan(HALF - 3);
      expect(pathDist(t.x, t.z), `${t.what} on a way`).toBeGreaterThan(1 + t.r * 0.5);
      for (const s of solid) expect(near(t, s), `${t.what} at (${s.x.toFixed(1)}, ${s.z.toFixed(1)})`).toBeGreaterThan(s.r + t.r - 0.001);
      for (const c of colliders) expect(near(t, c), `${t.what} in a collider at (${c.x}, ${c.z})`).toBeGreaterThan(c.r + t.r * 0.5);
    }
  });

  it('one mesh of its own colours within its budget; the prize heap only once made', () => {
    const pack = (made: boolean) => buildSweetAutumnPack(new THREE.Scene(), { groundY: () => 0, made });
    const before = pack(false), after = pack(true);
    const tris = (m: THREE.Mesh) => m.geometry.getAttribute('position').count / 3;
    expect(before.name).toBe('autumn-pack');
    expect((before.material as THREE.Material).userData.noSnow).toBe(true);
    expect(tris(after)).toBeGreaterThan(tris(before));
    expect(tris(after)).toBeLessThan(12000);
  });

  it('caramel lies among the sugar in the autumn', () => {
    const red = (look: 'autumn' | 'summer') => {
      let sum = 0;
      for (let x = -30; x <= 30; x += 3) for (let z = -30; z <= 30; z += 3) { const c = groundColor(x, z, new THREE.Color(), look); sum += c.r - c.b; }
      return sum;
    };
    expect(red('autumn')).toBeGreaterThan(red('summer') * 1.2);
  });
});
