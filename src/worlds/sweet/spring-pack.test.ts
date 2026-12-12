// @vitest-environment happy-dom
/** The things of the spring of the Sweet Land (WORLD-31 step 5): where they stand, what they take up, the ground's mint. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { FRIENDS } from './index';
import { FIGURE_AT, HALF_AT, TURN_AT } from './figure';
import { CAROUSEL, FOUNTAIN, HALF, SPAWN, TREE_ARCH, ZONES } from './layout';
import { buildScenery } from './scenery';
import { colliders, groundColor, pathDist } from './terrain';
import { BED, LOLLIES, TREES, TULIPS, buildSweetSpringPack } from './spring-pack';

vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));

const polosatik = FRIENDS.find((c) => c.id === 'polosatik')!;
const near = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const ahead = (d: number) => ({ x: polosatik.x + Math.sin(polosatik.heading) * d, z: polosatik.z + Math.cos(polosatik.heading) * d });
const things = [...LOLLIES.map((t, i) => ({ ...t, r: 0.8, what: `lollipop ${i}` })), ...TREES.map((t, i) => ({ ...t, r: 1, what: `tree ${i}` })), ...TULIPS.map((t, i) => ({ ...t, r: 0.4, what: `tulips ${i}` })), { ...BED, r: 0.9, what: 'bed' }];

describe('the spring of the Sweet Land (WORLD-31)', () => {
  afterEach(() => { colliders.length = 0; });

  it('its things stand off the ways, the people, the figurine, the task\'s ground and every collider', () => {
    buildScenery(new THREE.Scene());
    const others = FRIENDS.filter((f) => f !== polosatik).map((f) => ({ x: f.x, z: f.z, r: 2.5 }));
    const solid = [...others, { ...polosatik, r: 1.4 }, { ...SPAWN, r: 2.5 }, { ...TREE_ARCH, r: 3 }, { ...FOUNTAIN, r: FOUNTAIN.r + 1 },
      { ...CAROUSEL, r: CAROUSEL.r + 1 }, { ...FIGURE_AT, r: 1.4 }, { ...HALF_AT, r: 1.4 }, { ...TURN_AT, r: 1.4 },
      // the flower beds before Polosatik (./index.ts FLOWERS_AT) and the way the camera looks at them from
      { ...ahead(3), r: 2.6 }, { ...ahead(6), r: 2 }];
    for (const t of things) {
      expect(Math.min(near(t, ZONES.square), near(t, ZONES.garden)), t.what).toBeLessThan(16);
      expect(Math.hypot(t.x, t.z), t.what).toBeLessThan(HALF - 3);
      expect(pathDist(t.x, t.z), `${t.what} on a way`).toBeGreaterThan(1 + t.r * 0.5);
      for (const s of solid) expect(near(t, s), `${t.what} at (${s.x.toFixed(1)}, ${s.z.toFixed(1)})`).toBeGreaterThan(s.r + t.r - 0.001);
      for (const c of colliders) expect(near(t, c), `${t.what} in a collider at (${c.x}, ${c.z})`).toBeGreaterThan(c.r + t.r * 0.5);
    }
  });

  it('one mesh of its own colours within its budget; the bed only once made', () => {
    const pack = (made: boolean) => buildSweetSpringPack(new THREE.Scene(), { groundY: () => 0, made });
    const before = pack(false), after = pack(true);
    const tris = (m: THREE.Mesh) => m.geometry.getAttribute('position').count / 3;
    expect(before.name).toBe('spring-pack');
    expect((before.material as THREE.Material).userData.noSnow).toBe(true);
    expect(tris(after)).toBeGreaterThan(tris(before));
    expect(tris(after)).toBeLessThan(12000);
  });

  it('mint lies among the sugar in the spring', () => {
    const c = (look: 'spring' | 'summer') => {
      let green = 0;
      for (let x = -30; x <= 30; x += 3) for (let z = -30; z <= 30; z += 3) {
        const col = groundColor(x, z, new THREE.Color(), look);
        if (col.g > col.r) green++;
      }
      return green;
    };
    expect(c('spring')).toBeGreaterThan(c('summer') + 20);
  });
});
