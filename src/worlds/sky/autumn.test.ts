// @vitest-environment happy-dom
/**
 * The autumn of the Sky Islands (WORLD-31, ./autumn-look.ts, ./autumn-pack.ts, ./autumn-request.ts): what fades and is
 * hidden, the crowns and the grass in their autumn colours, its things in one mesh in place of the flowers and where they
 * stand, Mertsal's «Відліт птахів» and the perch it leaves.
 */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FRIENDS } from './index';
import { ISLANDS, RAIL } from './layout';
import { AUTUMN_GRASS, FLOWERS_MESH, GRASS_LOOK, GRASS_MESH } from './life';
import { AUTUMN_BUSH, AUTUMN_CROWNS, BLOSSOM, buildScenery, placeTrees } from './scenery';
import { colliders, pathDist } from './terrain';
import { FADED, dressSkyAutumn } from './autumn-look';
import { HAY_OFF, RESTING, buildSkyAutumnPack, skyHaystacks, skyPerch } from './autumn-pack';
import { AUTUMN_FLOCK, AUTUMN_KEY, FLOCK_AT, flockPlace } from './autumn-request';
import { READY } from '../../game/season';
import { STICKERS, YEAR_REQUESTS } from '../../game/year-map';

vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));

const near = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** Linear luminance of a colour: the bloom takes what is over 0.9 (src/core/renderer.ts). */
const lum = (c: THREE.Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

describe('the autumn of the islands (./autumn-look.ts)', () => {
  it('the flowers have faded: hidden; the grass stays, gone gold', () => {
    expect(FADED).toEqual([FLOWERS_MESH]);
    const scene = new THREE.Scene();
    for (const n of [FLOWERS_MESH, GRASS_MESH]) { const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()); m.name = n; scene.add(m); }
    expect(dressSkyAutumn(scene)).toBe(1);
    expect(scene.getObjectByName(FLOWERS_MESH)!.visible).toBe(false);
    expect(scene.getObjectByName(GRASS_MESH)!.visible).toBe(true);
    // gold, not the summer's green: its hue among the yellows and oranges, its tufts' colours too
    expect(AUTUMN_GRASS.hue![0]).toBeLessThan(0.15);
    expect(GRASS_LOOK.hue![0]).toBeGreaterThan(0.2);
    for (const c of [AUTUMN_GRASS.base, AUTUMN_GRASS.tip]) { const h = new THREE.Color(c).getHSL({ h: 0, s: 0, l: 0 }).h; expect(h).toBeGreaterThan(0.08); expect(h).toBeLessThan(0.16); }
  });

  it('the crowns: orange, copper, gold and red - no colour of the blossom, none washed out by the bloom', () => {
    expect(AUTUMN_CROWNS).toHaveLength(BLOSSOM.length);
    for (const c of AUTUMN_CROWNS) {
      expect(BLOSSOM as readonly string[]).not.toContain(c);
      const h = new THREE.Color(c).getHSL({ h: 0, s: 0, l: 0 }).h;
      expect(h, c).toBeLessThan(0.14);
      expect(lum(new THREE.Color(c)), c).toBeLessThan(0.9 / 1.45);
    }
  });

  it('the bushes: a warm tint - their lilac flowers go rusty, their leaves olive', () => {
    const t = new THREE.Color(AUTUMN_BUSH), lilac = new THREE.Color('#b080d0').multiply(t);
    expect(lilac.r).toBeGreaterThan(lilac.b * 1.5);
    expect(t.r).toBeGreaterThan(t.g); expect(t.g).toBeGreaterThan(t.b);
  });

  it('the Sky Islands are ready for the autumn; its request is on the map of the year with a sticker', () => {
    expect(READY.sky).toContain('autumn');
    expect(YEAR_REQUESTS).toContain(AUTUMN_KEY);
    expect(STICKERS[AUTUMN_KEY]?.art).toBe('bird-wedge');
  });
});

describe('the things of the autumn of the islands (./autumn-pack.ts)', () => {
  afterEach(() => { colliders.length = 0; });

  it('the haystacks: on the windmill island, beside its trees, inside the rails, off the ways and the people', () => {
    buildScenery(new THREE.Scene());
    const stacks = skyHaystacks(placeTrees().trees);
    expect(stacks.length).toBeGreaterThanOrEqual(2);
    expect(HAY_OFF).toBeGreaterThan(1);
    for (const s of stacks) {
      expect(near(s, ISLANDS.mills) + 0.7, `a haystack at (${s.x}, ${s.z}) over the rail`).toBeLessThan(ISLANDS.mills.r - RAIL * 0.5);
      expect(pathDist(s.x, s.z), `a haystack at (${s.x}, ${s.z}) on a way`).toBeGreaterThan(1.2);
      for (const c of colliders) expect(near(s, c), `a haystack in a collider at (${c.x}, ${c.z})`).toBeGreaterThan(c.r * 0.6);
      for (const f of FRIENDS) expect(near(f, s), f.id).toBeGreaterThan(2);
    }
  });

  it('one mesh of its own colours, no snow on it, within its budget; the perch of the request done adds its birds', () => {
    const plain = buildSkyAutumnPack(new THREE.Scene(), { groundY: () => 0 });
    expect(plain.name).toBe('autumn-pack');
    expect(plain.userData.noSnow).toBe(true);
    expect(plain.castShadow).toBe(false);
    const n0 = plain.geometry.getAttribute('position').count;
    expect(n0 / 3).toBeLessThan(5000);
    const m = FRIENDS.find((f) => f.id === 'mertsal')!;
    const done = buildSkyAutumnPack(new THREE.Scene(), { groundY: () => 0, perch: { x: m.x, z: m.z, heading: m.heading } });
    expect(done.geometry.getAttribute('position').count).toBeGreaterThan(n0 + RESTING * 50);
  });

  it('the perch stands beside Mertsal and behind him, not where the task of the request lies before him', () => {
    const m = FRIENDS.find((f) => f.id === 'mertsal')!;
    const p = skyPerch(m.x, m.z, m.heading), task = flockPlace(m.x, m.z, m.heading);
    expect(near(p, m)).toBeGreaterThan(1.2);
    expect(near(p, m)).toBeLessThan(2.5);
    expect(near(p, task)).toBeGreaterThan(FLOCK_AT);
    expect(pathDist(p.x, p.z)).toBeGreaterThan(0.5);
  });
});

describe('Mertsal\'s «Відліт птахів» (./autumn-request.ts)', () => {
  it('the perch of the task before him, the child facing him; the landed birds warm, the tokens on a copper leaf, under the bloom', () => {
    const m = FRIENDS.find((f) => f.id === 'mertsal')!;
    const at = flockPlace(m.x, m.z, m.heading);
    expect(near(at, m)).toBeCloseTo(FLOCK_AT, 5);
    expect(Math.cos(at.facing - m.heading)).toBeCloseTo(-1, 5);
    for (const c of [AUTUMN_FLOCK.other, AUTUMN_FLOCK.mat]) expect(lum(new THREE.Color(c)), c).toBeLessThan(0.9);
  });
});
