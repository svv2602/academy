// @vitest-environment happy-dom
/**
 * The summer's own things of the forest (./summer-things.ts): the wild strawberries in the grass - none near Kolyuchka's
 * baskets of «Ягоди» nor in their frame -, and the dragonflies over the stream.
 */
import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ARRIVAL, MAZE_IN, inMaze } from './layout';
import { placeTrees } from './scenery';
import { berriesPlace } from './summer-request';
import { DART_REACH, DRAGONFLIES_N, DRAGONFLIES_SEEN, STRAWBERRIES_SEEN, DRAGONFLY_SCALE, GRASS_BERRY, hangingBerryGeometry, STRAWBERRIES_N, STRAWBERRIES_OFF, buildDragonflies, buildStrawberries, dragonflyHomes, inBerriesFrame, strawberryGeometry, strawberryPlaces } from './summer-things';
import { WATER_Y, colliders, pathDist, streamDist } from './terrain';

const hedgehog = { pos: { x: MAZE_IN.x + 3.25, z: MAZE_IN.z - 2 }, def: { heading: -1.6 } };
const trees = () => { const { trees } = placeTrees(); for (const t of trees) colliders.push({ x: t.x, z: t.z, r: 0.45 * t.s }); return trees; };

afterEach(() => { colliders.length = 0; });

describe('the wild strawberries in the grass', () => {
  it('grow by the paths, off the trunks and the maze; none near the baskets of «Ягоди» nor in their frame', () => {
    const ts = trees(), at = berriesPlace(hedgehog as never), places = strawberryPlaces(at);
    expect(places.length).toBeGreaterThan(STRAWBERRIES_N * 0.8);
    for (const p of places) {
      expect(Math.hypot(p.x - at.x, p.z - at.z)).toBeGreaterThanOrEqual(STRAWBERRIES_OFF);
      expect(inBerriesFrame(p.x, p.z, at)).toBe(false);
      expect(inMaze(p.x, p.z)).toBe(false);
      expect(pathDist(p.x, p.z)).toBeLessThan(6);
      expect(streamDist(p.x, p.z)).toBeGreaterThan(1.5);
      for (const c of ts) expect(Math.hypot(p.x - c.x, p.z - c.z)).toBeGreaterThan(0.45 * c.s);
    }
  });

  it('the frame of the task is the camera\'s: before it, not behind it nor far aside', () => {
    const at = { x: 0, z: 0, facing: 0 };
    expect(inBerriesFrame(0, 4, at)).toBe(true);     // past the baskets, in the picture
    expect(inBerriesFrame(3, 6, at)).toBe(true);
    expect(inBerriesFrame(0, -10, at)).toBe(false);  // behind the camera
    expect(inBerriesFrame(20, -3, at)).toBe(false);  // far aside
  });

  it('a berry of the grass hangs on its stalk, its point down and out; its calyx small, on its top only', () => {
    const g = hangingBerryGeometry(), pos = g.getAttribute('position'), col = g.getAttribute('color'), red = new THREE.Color('#d8323a'), green = new THREE.Color('#3f8f3a');
    const of = (c: THREE.Color) => { const out: THREE.Vector3[] = []; for (let i = 0; i < pos.count; i++) if (Math.abs(col.getX(i) - c.r) < 1e-3 && Math.abs(col.getY(i) - c.g) < 1e-3 && Math.abs(col.getZ(i) - c.b) < 1e-3) out.push(new THREE.Vector3().fromBufferAttribute(pos, i)); return out; };
    const berry = of(red), calyx = of(green);
    expect(berry.length).toBeGreaterThan(0);
    expect(calyx.length).toBeGreaterThan(0);
    // its point: the red vertex farthest out (+x) is also the lowest - down and out, its side to the camera above
    const tip = berry.reduce((a, b) => (b.x > a.x ? b : a));
    expect(tip.y).toBeCloseTo(Math.min(...berry.map((v) => v.y)), 3);
    const cy = calyx.reduce((s, v) => s + v.y, 0) / calyx.length, cx = calyx.reduce((s, v) => s + v.x, 0) / calyx.length;
    expect(cy).toBeGreaterThan(tip.y + GRASS_BERRY.h * 0.4);
    expect(cx).toBeLessThan(tip.x);
    // no wider than the berry
    const span = (vs: THREE.Vector3[]) => Math.max(...vs.map((a) => Math.max(...vs.map((b) => a.distanceTo(b)))));
    expect(span(calyx)).toBeLessThanOrEqual(GRASS_BERRY.r * 2 + 1e-6);
  });

  it('a clump is low and light, one instanced mesh for all', () => {
    const g = strawberryGeometry();
    g.computeBoundingBox();
    expect(g.boundingBox!.max.y).toBeLessThan(0.3);
    // its triangles, times the clumps near the heroine: the forest's budget at the centre (the gate, 2026-12-13)
    expect(g.getAttribute('position').count / 3).toBeLessThanOrEqual(210);
    const places = strawberryPlaces(null), scene = new THREE.Scene(), s = buildStrawberries(scene, places, () => 0);
    expect(scene.children).toEqual([s.mesh]);
    expect(places.length).toBeGreaterThan(STRAWBERRIES_N * 0.8);
    s.dispose();
    expect(scene.children).toHaveLength(0);
  });

  it('only the clumps near the heroine are drawn, and none far from all', () => {
    const places = strawberryPlaces(null), scene = new THREE.Scene(), s = buildStrawberries(scene, places, () => 0);
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    let most = 0;
    for (const o of places) {
      s.near(o.x, o.z);
      const want = places.filter((w) => Math.hypot(w.x - o.x, w.z - o.z) <= STRAWBERRIES_SEEN).length;
      expect(s.mesh.count).toBe(want);
      expect(s.mesh.visible).toBe(true);
      for (let i = 0; i < s.mesh.count; i++) {
        s.mesh.getMatrixAt(i, m); m.decompose(p, q, sc);
        expect(Math.hypot(p.x - o.x, p.z - o.z)).toBeLessThanOrEqual(STRAWBERRIES_SEEN + 1e-6);
      }
      most = Math.max(most, want);
    }
    // never all of them at once
    expect(most).toBeLessThan(places.length);
    s.near(1e4, 1e4);
    expect(s.mesh.count).toBe(0);
    expect(s.mesh.visible).toBe(false);
    s.dispose();
  });
});

describe('the dragonflies', () => {
  it('keep over the stream, far from Kolyuchka\'s task', () => {
    trees();
    const at = berriesPlace(hedgehog as never), homes = dragonflyHomes();
    expect(homes).toHaveLength(DRAGONFLIES_N);
    for (const h of homes) {
      expect(streamDist(h.x, h.z)).toBeLessThan(0.1);
      expect(h.y).toBeGreaterThan(0.4);
      expect(Math.hypot(h.x - at.x, h.z - at.z)).toBeGreaterThan(25);
    }
  });

  it('are one instanced mesh moved in the shader by the game\'s time', () => {
    const scene = new THREE.Scene(), d = buildDragonflies(scene, () => 0);
    expect(scene.children).toEqual([d.mesh]);
    expect(d.mesh.count).toBe(DRAGONFLIES_N);
    // culled whole out of the picture, its sphere holding every dart
    expect(d.mesh.frustumCulled).toBe(true);
    for (const h of d.homes) expect(Math.hypot(h.x - d.mesh.boundingSphere!.center.x, h.z - d.mesh.boundingSphere!.center.z) + 2.9).toBeLessThan(d.mesh.boundingSphere!.radius + 0.01);
    expect(DART_REACH).toBeGreaterThan((0.85 + 2.2) * DRAGONFLY_SCALE);
    d.dispose();
  });

  it('fly over the water, not over the stream\'s bed under it', () => {
    const scene = new THREE.Scene(), d = buildDragonflies(scene, () => -1.6), m = new THREE.Matrix4(), p = new THREE.Vector3();
    for (let i = 0; i < d.mesh.count; i++) { d.mesh.getMatrixAt(i, m); expect(p.setFromMatrixPosition(m).y).toBeGreaterThan(WATER_Y + 0.4); }
    const sh = { uniforms: {} as Record<string, unknown>, vertexShader: '#include <begin_vertex>', fragmentShader: '' };
    (d.mesh.material as THREE.MeshStandardMaterial).onBeforeCompile(sh as never, null as never);
    expect(sh.uniforms.uTime).toBeTruthy();
    expect(sh.vertexShader).toContain('aSeed');
    d.dispose();
  });

  it('none on the central glade where she comes in: its view is the forest\'s heaviest', () => {
    for (const o of strawberryPlaces(null)) expect(Math.hypot(o.x - ARRIVAL.x, o.z - ARRIVAL.z)).toBeGreaterThan(STRAWBERRIES_SEEN);
  });

  it('with a camera, only the near clumps in its picture are drawn', () => {
    const places = strawberryPlaces(null), scene = new THREE.Scene(), s = buildStrawberries(scene, places, () => 0);
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    let fewer = 0;
    for (const o of places) {
      const cam = new THREE.PerspectiveCamera(55, 844 / 390, 0.1, 400);
      cam.position.set(o.x, 3, o.z); cam.lookAt(o.x + 10, 1, o.z); cam.updateMatrixWorld();
      s.near(o.x, o.z, cam);
      const all = places.filter((w) => Math.hypot(w.x - o.x, w.z - o.z) <= STRAWBERRIES_SEEN).length;
      for (let i = 0; i < s.mesh.count; i++) {
        s.mesh.getMatrixAt(i, m); m.decompose(p, q, sc);
        expect(p.x - o.x).toBeGreaterThan(-2);          // none well behind the camera
      }
      if (s.mesh.count < all) fewer++;
    }
    expect(fewer).toBeGreaterThan(0);
    s.dispose();
  });

  it('the dragonflies are seen only near their stretch of the stream', () => {
    const scene = new THREE.Scene(), d = buildDragonflies(scene, () => 0), h = d.homes[0];
    expect(d.seen(h.x, h.z)).toBe(true);
    expect(d.seen(h.x + DRAGONFLIES_SEEN - 0.1, h.z)).toBe(true);
    expect(d.seen(1e4, 1e4)).toBe(false);
    d.dispose();
  });
});
