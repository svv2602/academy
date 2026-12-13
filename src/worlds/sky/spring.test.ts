// @vitest-environment happy-dom
/**
 * The spring of the Sky Islands (WORLD-31): fresh grass, the pebbles hidden and their call taken by the spring's pack
 * (birdhouses, nests, Veterok's own birdhouse once his «Шпаківня» is done); his request is on the map of the year.
 */
import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { colliders } from './terrain';
import { READY } from '../../game/season';
import { STICKERS, YEAR_REQUESTS } from '../../game/year-map';
import { GRASS_LOOK, SPRING_GRASS, STONES_MESH } from './life';
import { ISLANDS } from './layout';
import { placeTrees } from './scenery';
import { dressSkySpring, SPRING_HIDDEN } from './spring-look';
import { HOUSES_AN_ISLAND, NESTS, buildSkySpringPack, skyBirdhouses } from './spring-pack';
import { SPRING_FLOCK, SPRING_KEY } from './spring-request';

const hue = (c: string) => new THREE.Color(c).getHSL({ h: 0, s: 0, l: 0 }).h;
const vertices = (m: THREE.Mesh) => m.geometry.getAttribute('position').count;

describe('the look of the spring of the islands', () => {
  afterEach(() => { colliders.length = 0; });

  it('the grass: green and fresher than the summer\'s, lighter at its tips', () => {
    for (const c of [SPRING_GRASS.base!, SPRING_GRASS.tip!]) { expect(hue(c)).toBeGreaterThan(0.2); expect(hue(c)).toBeLessThan(0.36); }
    expect(new THREE.Color(SPRING_GRASS.base!).getHSL({ h: 0, s: 0, l: 0 }).s).toBeGreaterThan(new THREE.Color(GRASS_LOOK.base!).getHSL({ h: 0, s: 0, l: 0 }).s);
  });

  it('hides the pebbles of the grass, and only them', () => {
    expect(SPRING_HIDDEN).toEqual([STONES_MESH]);
    const scene = new THREE.Scene(), stones = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()), other = new THREE.Mesh();
    stones.name = STONES_MESH; other.name = 'sky-grass';
    scene.add(stones, other);
    expect(dressSkySpring(scene)).toBe(1);
    expect(stones.visible).toBe(false);
    expect(other.visible).toBe(true);
  });

  it('the Sky Islands are ready for the spring; its request is on the map of the year with a sticker', () => {
    expect(READY.sky).toEqual(['winter', 'spring', 'autumn']);
    expect(YEAR_REQUESTS).toContain(SPRING_KEY);
    expect(STICKERS[SPRING_KEY]?.art).toBe('birdhouse');
    expect(SPRING_FLOCK.house).toBeDefined();
  });
});

describe('the things of the spring of the islands (./spring-pack.ts)', () => {
  afterEach(() => { colliders.length = 0; });

  it('the birdhouses: by the trees of the windmill and the castle islands, on their islands, two each', () => {
    const houses = skyBirdhouses(placeTrees().trees);
    expect(houses.length).toBe(2 * HOUSES_AN_ISLAND);
    for (const h of houses) {
      const on = (['mills', 'castle'] as const).some((id) => Math.hypot(h.x - ISLANDS[id].x, h.z - ISLANDS[id].z) < ISLANDS[id].r);
      expect(on, JSON.stringify(h)).toBe(true);
    }
  });

  it('one mesh, named; Veterok\'s birdhouse only once his request is done', () => {
    const scene = new THREE.Scene(), ground = () => 0;
    const plain = buildSkySpringPack(scene, { groundY: ground });
    expect(plain.name).toBe('spring-pack');
    expect(NESTS).toBeGreaterThan(0);
    const done = buildSkySpringPack(new THREE.Scene(), { groundY: ground, house: { x: ISLANDS.pier.x, z: ISLANDS.pier.z, heading: 1 } });
    expect(vertices(done)).toBeGreaterThan(vertices(plain));
    let meshes = 0;
    scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes++; });
    expect(meshes).toBe(1);
  });
});
