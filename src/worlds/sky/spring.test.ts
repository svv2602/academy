// @vitest-environment happy-dom
/**
 * The spring of the Sky Islands (WORLD-31): fresh grass, the pebbles hidden and their call taken by the spring's pack
 * (birdhouses, nests, Veterok's own birdhouse once his «Шпаківня» is done); his request is on the map of the year.
 */
import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { colliders, groundColor, islandAt, pathDist } from './terrain';
import { READY } from '../../game/season';
import { STICKERS, YEAR_REQUESTS } from '../../game/year-map';
import { FLOWERS_MESH, GRASS_LOOK, SPRING_GRASS, STONES_MESH } from './life';
import { ISLANDS } from './layout';
import { BLOSSOM, SPRING_CROWNS, placeTrees } from './scenery';
import { dressSkySpring, SPRING_HIDDEN, SPRING_PETALS } from './spring-look';
import { SEASON_MOTES } from '../../game/meadow/meadow';
import { HOUSES_AN_ISLAND, NESTS, buildSkySpringPack, skyBirdhouses } from './spring-pack';
import { SPRING_FLOCK, SPRING_KEY, TASK_HIDDEN } from './spring-request';
import creaturesSource from './creatures.ts?raw';
import { LAMBS_MESH, lambsAway } from './creatures';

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

describe('the look of the spring (the lead\'s pictures of 2026-12-13: «острови зазеленіли», no frost)', () => {
  it('the ground of every island green, the ways too, greener than the summer\'s', () => {
    const green = (c: THREE.Color) => c.g - Math.max(c.r, c.b);
    for (const i of Object.values(ISLANDS)) {
      let spring = 0, summer = 0, n = 0;
      for (let k = 0; k < 48; k++) for (const f of [0.2, 0.45, 0.7]) {
        const x = i.x + Math.cos(k) * i.r * f, z = i.z + Math.sin(k) * i.r * f;
        if (!islandAt(x, z)) continue;
        const c = groundColor(x, z, new THREE.Color(), false, true);
        expect(green(c), `${x.toFixed(1)},${z.toFixed(1)} path ${pathDist(x, z).toFixed(1)}`).toBeGreaterThan(0.02);
        spring += green(c); summer += green(groundColor(x, z, new THREE.Color())); n++;
      }
      expect(spring / n).toBeGreaterThan(summer / n + 0.1);
    }
  });
  it('the crowns pink and young green, none of the summer\'s white or lilac; the petals pink, none white', () => {
    const hsl = (c: string) => new THREE.Color(c).getHSL({ h: 0, s: 0, l: 0 });
    for (const c of SPRING_CROWNS) expect(BLOSSOM as readonly string[]).not.toContain(c);
    expect(SPRING_CROWNS.filter((c) => hsl(c).h > 0.2 && hsl(c).h < 0.4).length).toBeGreaterThanOrEqual(2);
    for (const c of SPRING_CROWNS) expect(hsl(c).s).toBeGreaterThan(0.5);
    const second = new THREE.Color(SPRING_PETALS.second.color), meadow = new THREE.Color(SEASON_MOTES.spring!.second!.color as string);
    expect(second.r - second.g).toBeGreaterThan(meadow.r - meadow.g + 0.1);
  });
});

describe('a task in the world sees nothing over its tokens', () => {
  it('the spring hides the grass flowers; every task of the islands hides the lambs, and shows them again as it closes', async () => {
    expect(TASK_HIDDEN).toContain(FLOWERS_MESH);
    const scene = new THREE.Scene(), lambs = new THREE.Object3D();
    lambs.name = LAMBS_MESH; scene.add(lambs);
    let seen: boolean | null = null;
    const inner = { open: null, play: async () => { seen = lambs.visible; return 'closed' as never; }, tap: () => false, update: () => {} };
    const player = lambsAway(inner, scene);
    await player.play({} as never);
    expect(seen).toBe(false);
    expect(lambs.visible).toBe(true);
    // a task that throws still gives them back
    const failing = lambsAway({ ...inner, play: async () => { throw new Error('closed'); } }, scene);
    await expect(failing.play({} as never)).rejects.toThrow();
    expect(lambs.visible).toBe(true);
    expect(creaturesSource).toContain("kind === 'lamb' ? LAMBS_MESH");
  });
});
