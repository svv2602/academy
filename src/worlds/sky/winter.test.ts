// @vitest-environment happy-dom
/**
 * The winter of the Sky Islands (WORLD-31, ./winter-look.ts, ./winter-pack.ts): what the snow covers and what it leaves,
 * what it hides, its things in one mesh in place of what it hides, where they stand.
 */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FRIENDS } from './index';
import { ISLANDS, RAIL, SPAWN } from './layout';
import { paintMaterial } from './landmarks';
import { FLOWERS_MESH, GRASS_MESH } from './life';
import { buildScenery, placeTrees } from './scenery';
import { WINTER_GROUND, WINTER_RIM, colliders, groundColor, pathDist } from './terrain';
import { SNOW_TINT, SNOW_WHITE } from '../../game/season';
import { BARE, LIVING, UNDER_SNOW, dressSkyWinter } from './winter-look';
import { SLED_AWAY, buildSkyWinterPack, skyDrifts, skySled } from './winter-pack';

vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));

const near = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const snowed = (m: THREE.Material) => m.customProgramCacheKey().includes('snow');

describe('the snow of the islands (./winter-look.ts)', () => {
  it('lies on the castle, not on the clouds that wear its painted material; the living and the clouds stay bare', () => {
    const scene = new THREE.Scene(), paint = paintMaterial();
    const castle = new THREE.Mesh(new THREE.BoxGeometry(), paint), bridges = new THREE.Mesh(new THREE.BoxGeometry(), paint);
    bridges.name = 'cloud-bridges';
    const rails = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()); rails.name = 'cloud-rails';
    const birds = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial(), 2); birds.name = 'sky-bird';
    scene.add(castle, bridges, rails, birds);
    expect(dressSkyWinter(scene, () => false)).toBeGreaterThan(0);
    expect(castle.material).toBe(paint);
    expect(snowed(paint)).toBe(true);
    expect(bridges.material).not.toBe(paint);
    expect(snowed(bridges.material as THREE.Material)).toBe(false);
    expect(snowed(rails.material as THREE.Material)).toBe(false);
    expect(snowed(birds.material as THREE.Material)).toBe(false);
  });

  it('bends the light of the decks once, though they share a material, and smooths the puffs', () => {
    const scene = new THREE.Scene(), painted = new THREE.MeshStandardMaterial();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(), painted); deck.name = 'cloud-bridges';
    const gap = new THREE.Mesh(new THREE.BoxGeometry(), painted); gap.name = 'cloud-gap-deck';
    const puffs = new THREE.Mesh(new THREE.IcosahedronGeometry(2, 1), new THREE.MeshStandardMaterial({ flatShading: true })); puffs.name = 'cloud-puffs';
    scene.add(deck, gap, puffs);
    dressSkyWinter(scene, () => false);
    const compiled = (m: THREE.Material) => {
      const sh = { uniforms: {}, fragmentShader: 'void main() {\n#include <opaque_fragment>\n}', vertexShader: '' };
      m.onBeforeCompile(sh as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
      return sh.fragmentShader;
    };
    expect(gap.material).toBe(deck.material);
    expect(compiled(deck.material).match(/uniform float uWinterDusk;/g)).toHaveLength(1);
    expect((puffs.material as THREE.MeshStandardMaterial).flatShading).toBe(false);
    expect(puffs.geometry.index).not.toBeNull();   // the corners joined: one normal a corner
  });

  it('hides the flowers and the grass under it, and names every cloud and creature of the islands', () => {
    expect(UNDER_SNOW).toEqual([FLOWERS_MESH, GRASS_MESH]);
    const scene = new THREE.Scene();
    for (const n of UNDER_SNOW) { const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()); m.name = n; scene.add(m); }
    dressSkyWinter(scene, () => false);
    for (const n of UNDER_SNOW) expect(scene.getObjectByName(n)!.visible, n).toBe(false);
    for (const n of ['cloud-bridges', 'cloud-gap-deck', 'cloud-rails', 'cloud-puffs', 'cloud-sea', 'sky-clouds']) expect(BARE.has(n), n).toBe(true);
    expect([...LIVING]).toEqual(['sky-bird', 'sky-lamb']);
  });
});

describe('the islands read among the clouds in the winter', () => {
  it('the snow is colder and darker than the white of the clouds and of every other place', () => {
    const t = SNOW_TINT.sky!;
    for (let k = 0; k < 3; k++) expect(t[k]).toBeLessThan(SNOW_WHITE[k]);
    expect(t[2]).toBeGreaterThan(t[0] + 0.1);
  });

  it('the ground: snow under its own colours, the ways the lightest under the bloom, the rim deeper where the island ends', () => {
    expect(BARE.has('sky-ground')).toBe(true);
    const c = ISLANDS.castle, at = (x: number, z: number) => groundColor(x, z, new THREE.Color(), true);
    // a point of plain snow on the castle island: off the ways, away from the rim
    const snow = [...Array(40).keys()].map((k) => ({ x: c.x + Math.cos(k) * c.r * 0.55, z: c.z + Math.sin(k) * c.r * 0.55 })).find((p) => pathDist(p.x, p.z) > 4)!;
    const plain = at(snow.x, snow.z), cloud = new THREE.Color('#ffffff');
    expect(plain.b).toBeGreaterThan(plain.r);
    expect(plain.getHSL({ h: 0, s: 0, l: 0 }).l).toBeLessThan(cloud.getHSL({ h: 0, s: 0, l: 0 }).l - 0.15);
    // the rim: by the edge, out of the way, deeper than the snow
    const u = { x: (snow.x - c.x) / Math.hypot(snow.x - c.x, snow.z - c.z), z: (snow.z - c.z) / Math.hypot(snow.x - c.x, snow.z - c.z) };
    const rim = at(c.x + u.x * (c.r - 0.5), c.z + u.z * (c.r - 0.5));
    expect(rim.getHSL({ h: 0, s: 0, l: 0 }).l).toBeLessThan(plain.getHSL({ h: 0, s: 0, l: 0 }).l - 0.05);
    expect(WINTER_RIM).toBeGreaterThan(1.2);
    // a way's middle the lightest of the ground, but not the clouds' white: its linear light under the bloom's threshold
    // (0.9) with room for the sun - white, it washed out the feeders' task at q2 (2026-12-12). The way to the windmills
    // runs along +x from the island's middle.
    const way = { x: c.x + c.r * 0.5, z: c.z };
    expect(pathDist(way.x, way.z)).toBeLessThan(1);
    const w = at(way.x, way.z), lum = 0.2126 * w.r + 0.7152 * w.g + 0.0722 * w.b;
    expect(w.getHexString()).toBe(new THREE.Color(WINTER_GROUND.way).getHexString());
    expect(lum).toBeLessThan(0.75);
    expect(w.getHSL({ h: 0, s: 0, l: 0 }).l).toBeGreaterThan(plain.getHSL({ h: 0, s: 0, l: 0 }).l);
  });
});

describe('the things of the winter of the islands (./winter-pack.ts)', () => {
  afterEach(() => { colliders.length = 0; });

  it('a drift at the foot of each tree, inside the rails, off the ways and the people', () => {
    buildScenery(new THREE.Scene());
    const trees = placeTrees().trees, drifts = skyDrifts(trees);
    expect(drifts).toHaveLength(trees.length);
    for (const [x, z, r] of drifts) {
      const i = Object.values(ISLANDS).find((s) => near(s, { x, z }) < s.r)!;
      expect(i, `a drift at (${x}, ${z}) off every island`).toBeTruthy();
      expect(near(i, { x, z }) + r * 0.6, `a drift at (${x}, ${z}) over the rail`).toBeLessThan(i.r - RAIL * 0.5);
      expect(pathDist(x, z), `a drift at (${x}, ${z}) on a way`).toBeGreaterThan(1);
      for (const f of FRIENDS) expect(near(f, { x, z }), `a drift at (${x}, ${z}) by ${f.id}`).toBeGreaterThan(1.5);
    }
  });

  it('the sled stands on the castle island, away from where she comes in, off the ways and every collider', () => {
    buildScenery(new THREE.Scene());
    const sled = skySled();
    expect(near(sled, ISLANDS.castle)).toBeLessThan(ISLANDS.castle.r - RAIL);
    expect(near(sled, SPAWN)).toBeGreaterThan(SLED_AWAY - 2);
    expect(pathDist(sled.x, sled.z)).toBeGreaterThan(1.5);
    for (const c of colliders) expect(near(sled, c), `the sled in a collider at (${c.x}, ${c.z})`).toBeGreaterThan(c.r * 0.8);
    for (const f of FRIENDS) expect(near(f, sled), f.id).toBeGreaterThan(2);
  });

  it('one mesh of its own colours, no snow of the shader on it, within its budget', () => {
    const pack = buildSkyWinterPack(new THREE.Scene(), { groundY: () => 0 });
    expect(pack.name).toBe('winter-pack');
    expect(pack.userData.noSnow).toBe(true);
    expect((pack.material as THREE.Material).userData.noSnow).toBe(true);
    expect(pack.castShadow).toBe(false);
    expect(pack.geometry.getAttribute('position').count / 3).toBeLessThan(5000);
  });
});
