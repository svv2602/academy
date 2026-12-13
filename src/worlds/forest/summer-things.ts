/**
 * The summer details of the forest (the customer's «добавляем летние детали» of 2026-12-12, the lead's «ДА на А и Б» of
 * 2026-12-13): what stays of Kolyuchka's request «Ягоди» (./summer-request.ts) - two baskets heaped with wild
 * strawberries by him from the moment it is solved; clumps of wild strawberries in the grass by the paths, none near the
 * request's baskets nor in its frame (its berries are counted - no berry of the grass is taken for one of them); and
 * dragonflies darting over the stream. Our own simple shapes, one mesh each; the dragonflies move in the shader.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { uTime } from '../../core/materials';
import { mulberry32 } from '../../core/util';
import { COLLECT, DAILY_PLACES } from './collect';
import { ARRIVAL, EASEL, HALF, inMaze, STREAM, ZONES } from './layout';
import { BASKET, basketGeometry, berryGeometry } from './summer-request';
import { WATER_Y, colliders, pathDist, streamDist } from './terrain';
import { FIND_CLEAR, PATH_CLEAR } from './undergrowth';
import { painted } from '../../game/worldtasks/compose';

/** The name of the mesh of what was made (tools/world-pass.mjs 5c `mesh`: not there before the request, there after it). */
export const SUMMER_MADE = 'forest-summer-made';
/** Berries heaped on each basket. */
export const HEAP = 14;

/** Where the two full baskets stand by a resident: at his side (`side` m to his right and left of the way he looks), a little behind. */
export function basketsBeside(d: { x: number; z: number; heading: number }, side = 0.95, back = 0.35): { x: number; z: number }[] {
  const fx = Math.sin(d.heading), fz = Math.cos(d.heading), rx = Math.cos(d.heading), rz = -Math.sin(d.heading);
  return [1, -1].map((s) => ({ x: d.x + rx * side * s - fx * back, z: d.z + rz * side * s - fz * back }));
}

/** A basket heaped with berries: the basket and `HEAP` berries in a low dome over its opening, each turned its own way. */
export function fullBasketGeometry(seed = 7): THREE.BufferGeometry {
  const rng = mulberry32(seed), berry = berryGeometry(), parts = [basketGeometry()];
  for (let i = 0; i < HEAP; i++) {
    // a sunflower's spiral over the opening, higher in the middle
    const t = (i + 0.5) / HEAP, a = i * 2.39996, d = Math.sqrt(t) * (BASKET.r - 0.1);
    const b = berry.clone()
      .rotateX((rng() - 0.5) * 0.9).rotateY(rng() * Math.PI * 2)
      .translate(Math.cos(a) * d, BASKET.h - 0.05 + (1 - t) * 0.12, Math.sin(a) * d);
    parts.push(b);
  }
  berry.dispose();
  const geo = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  geo.computeVertexNormals();
  return geo;
}

/** The two full baskets at `at`, one mesh; on the ground of `groundY`. */
export function buildBerryBaskets(scene: THREE.Scene, at: { x: number; z: number }[], groundY: (x: number, z: number) => number) {
  const one = fullBasketGeometry(), parts = at.map((p, i) => one.clone().rotateY(i * 1.3).translate(p.x, groundY(p.x, p.z), p.z));
  one.dispose();
  const geometry = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, flatShading: true });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = SUMMER_MADE; mesh.castShadow = false; mesh.receiveShadow = true;
  scene.add(mesh);
  return { mesh, dispose: () => { scene.remove(mesh); geometry.dispose(); material.dispose(); } };
}

// ----- the wild strawberries in the grass -----

/** How many clumps of wild strawberries grow by the paths in the summer. */
export const STRAWBERRIES_N = 44;
/** m: no clump this near the middle of the request's baskets (the lead's ~6 m), nor in the frame of its camera. */
export const STRAWBERRIES_OFF = 6;
/** The frame of the request seen from its camera: as far as this, this wide each side of its line of sight. */
export const FRAME = { far: 32, half: 0.95 } as const;

/** Whether (x, z) is in the picture of the request at `at` (its camera at most 5.5 m behind it, looking over it). */
export function inBerriesFrame(x: number, z: number, at: { x: number; z: number; facing: number }): boolean {
  const fx = Math.sin(at.facing), fz = Math.cos(at.facing), cx = at.x - fx * 5.5, cz = at.z - fz * 5.5;
  const vx = x - cx, vz = z - cz, d = Math.hypot(vx, vz);
  if (d > FRAME.far) return false;
  return d < 1e-6 || Math.acos((vx * fx + vz * fz) / d) < FRAME.half;
}

/**
 * Where the clumps grow: on the grass beside the paths (where the child walks and sees them), off the stream, the maze,
 * the zones' middles, the trunks and every find (a red berry by a cone of the collection would be taken for it); none
 * `STRAWBERRIES_OFF` m near the request's baskets nor in its frame (`berries`: their place, null - not in the summer);
 * none on the central glade, `STRAWBERRIES_SEEN` m about where she comes in (`ARRIVAL`): its view to the village is
 * the forest's heaviest picture, at its budget before the summer (the gate, 2026-12-13).
 */
export function strawberryPlaces(berries: { x: number; z: number; facing: number } | null, seed = 41): { x: number; z: number; rot: number; s: number }[] {
  const rnd = mulberry32(seed), out: { x: number; z: number; rot: number; s: number }[] = [];
  const zones = Object.values(ZONES), finds = [...COLLECT.items, ...DAILY_PLACES, EASEL];
  for (let tries = 0; out.length < STRAWBERRIES_N && tries < STRAWBERRIES_N * 60; tries++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * (HALF - 4), x = Math.cos(a) * r, z = Math.sin(a) * r;
    const path = pathDist(x, z);
    if (path < PATH_CLEAR || path > PATH_CLEAR + 2.5 || streamDist(x, z) < 2 || inMaze(x, z, 2)) continue;
    if (zones.some((p) => Math.hypot(p.x - x, p.z - z) < 6) || finds.some((f) => Math.hypot(f.x - x, f.z - z) < FIND_CLEAR + 1)) continue;
    if (colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 0.4) || out.some((o) => Math.hypot(o.x - x, o.z - z) < 2.5)) continue;
    if (berries && (Math.hypot(berries.x - x, berries.z - z) < STRAWBERRIES_OFF || inBerriesFrame(x, z, berries))) continue;
    if (Math.hypot(ARRIVAL.x - x, ARRIVAL.z - z) <= STRAWBERRIES_SEEN) continue;
    out.push({ x, z, rot: rnd() * Math.PI * 2, s: 1.5 + rnd() * 0.5 });
  }
  return out;
}

const LEAF = '#4f9a3e', LEAF_DARK = '#3c7a32', BLOSSOM = '#fbf6e8', HEART = '#f0c419';
const CALYX_SMALL = '#3f8f3a', RED = '#d8323a', SEED = '#f2d98a', STALK = '#5b8a3a';
/** m: a berry of the grass - its width, its length (point to calyx). */
export const GRASS_BERRY = { r: 0.052, h: 0.11 } as const;

/**
 * A berry of the grass, hanging (the lead 2026-12-13: seen from above the task's berry read as a red cup with greens in
 * it): a red cone on a stalk, its point down and out (+x), so its side is what is seen; a small calyx on its top only,
 * no wider than the berry; light seeds on its side. Its stalk starts at the origin (the clump's middle, under the leaves).
 */
export function hangingBerryGeometry(): THREE.BufferGeometry {
  const { r, h } = GRASS_BERRY, tilt = 1.0;                 // rad from hanging straight down
  const top = new THREE.Vector3(0.12, 0.11, 0);             // where the stalk meets the berry
  const along = new THREE.Vector3(Math.sin(tilt), -Math.cos(tilt), 0);   // from its calyx to its point
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), along);
  const place = (g: THREE.BufferGeometry) => g.applyQuaternion(q).translate(top.x, top.y, top.z);
  const parts = [
    // the berry: its point down along -y before it is turned, its calyx end at the origin
    place(painted(new THREE.ConeGeometry(r, h, 6).rotateX(Math.PI).translate(0, -h / 2, 0), RED)),
    // open below: it sits on the berry's top
    place(painted(new THREE.ConeGeometry(r * 0.75, 0.012, 5, 1, true).translate(0, 0.004, 0), CALYX_SMALL)),
  ];
  // the seeds: small light flecks on the berry's side, half way down and lower (four: the forest's budget, 2026-12-13)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + (i % 2) * 0.5, y = -h * (0.35 + (i % 3) * 0.17), rr = r * (1 + y / h) + 0.002;
    parts.push(place(painted(new THREE.TetrahedronGeometry(0.009).translate(Math.cos(a) * rr, y, Math.sin(a) * rr), SEED)));
  }
  // the stalk: from the clump's middle up and out to the calyx
  const len = top.length(), stalk = new THREE.CylinderGeometry(0.006, 0.006, len, 3, 1, true).translate(0, len / 2, 0);
  stalk.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().normalize()));
  parts.push(painted(stalk, STALK));
  const geo = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!;
  for (const p of parts) p.dispose();
  return geo;
}

/** A clump: five leaves of three round leaflets low over the ground (flat, seen from above), three berries hanging out on their stalks, a white flower. */
export function strawberryGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2, d = 0.13;
    for (let k = -1; k <= 1; k++) {
      parts.push(painted(new THREE.CircleGeometry(0.07, 5).rotateX(-Math.PI / 2 + 0.25).scale(1, 1, 1.35).translate(0, 0, 0.08).rotateY(k * 0.7)
        .translate(0, 0.1 + (i % 2) * 0.03, 0).rotateY(a).translate(Math.sin(a) * d, 0, Math.cos(a) * d), i % 2 ? LEAF : LEAF_DARK));
    }
  }
  const berry = hangingBerryGeometry();
  for (const [a, d] of [[0.6, 0.2], [2.5, 0.22], [4.4, 0.18]]) parts.push(berry.clone().rotateY(a - Math.PI / 2).translate(Math.sin(a) * d, 0, Math.cos(a) * d));
  berry.dispose();
  // the flower: flat discs facing up (seen from above)
  parts.push(painted(new THREE.CircleGeometry(0.05, 5).rotateX(-Math.PI / 2).translate(-0.05, 0.205, 0.02), BLOSSOM));
  parts.push(painted(new THREE.CircleGeometry(0.015, 4).rotateX(-Math.PI / 2).translate(-0.05, 0.208, 0.02), HEART));
  const geo = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!;
  for (const p of parts) p.dispose();
  geo.computeVertexNormals();
  return geo;
}

/**
 * m: the clumps drawn are those this near the heroine, no farther (a clump is a few pixels there). All 44 in one mesh
 * cost their triangles from anywhere its sphere is seen - over the forest's budget at the centre (the gate, 2026-12-13).
 */
export const STRAWBERRIES_SEEN = 25;
/**
 * The clumps at `places`, one instanced mesh; `near(x, z, camera)` (each frame) keeps in it only those
 * `STRAWBERRIES_SEEN` near the heroine and, with a camera, in its picture (its last frame's, a clump's reach wider).
 */
export function buildStrawberries(scene: THREE.Scene, places: readonly { x: number; z: number; rot: number; s: number }[], groundY: (x: number, z: number) => number) {
  const geometry = strawberryGeometry(), material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true });
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, places.length));
  mesh.name = 'forest-summer-strawberries'; mesh.castShadow = false; mesh.receiveShadow = true;
  const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
  const all = places.map((o) => new THREE.Matrix4().compose(p.set(o.x, groundY(o.x, o.z), o.z), q.setFromAxisAngle(up, o.rot), s.setScalar(o.s)));
  const frustum = new THREE.Frustum(), view = new THREE.Matrix4(), ball = new THREE.Sphere();
  const near = (x: number, z: number, camera?: THREE.Camera) => {
    if (camera) frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    let n = 0;
    places.forEach((o, i) => {
      if (Math.hypot(o.x - x, o.z - z) > STRAWBERRIES_SEEN) return;
      if (camera && !frustum.intersectsSphere(ball.set(p.setFromMatrixPosition(all[i]), 0.5 * o.s + 0.5))) return;
      mesh.setMatrixAt(n++, all[i]);
    });
    mesh.count = n;
    mesh.visible = n > 0;
    mesh.instanceMatrix.needsUpdate = true;
    if (n) mesh.computeBoundingSphere();
  };
  mesh.count = 0; mesh.visible = false;
  scene.add(mesh);
  return { mesh, near, dispose: () => { scene.remove(mesh); geometry.dispose(); material.dispose(); mesh.dispose(); } };
}

// ----- the dragonflies over the stream -----

/** How many dragonflies dart over the stream, and where each keeps: a stretch of it between its middle points. */
export const DRAGONFLIES_N = 6;
/** How much bigger than its 0.3 m a dragonfly is drawn: seen from the bank, a true size is a speck. */
/** m a dragonfly strays from its home in the shader at most (its loop 0.85 and its dart 2.2, drawn `DRAGONFLY_SCALE` bigger, a little more). */
export const DART_REACH = (0.85 + 2.2) * 1.6 + 0.5;
/** How much bigger than its 0.3 m a dragonfly is drawn: seen from the bank, a true size is a speck (its loops and darts grow with it). */
export const DRAGONFLY_SCALE = 1.6;
/** m: the dragonflies are drawn with the heroine this near one of their homes, no farther. */
export const DRAGONFLIES_SEEN = 22;
const BODY = '#1f8fb0', BODY_DARK = '#155e7a', WING = '#d6eef5';

/** Where each dragonfly keeps: a point of the stream between its middle points (the bridges' stretch), 0.5-1.3 m over it. */
export function dragonflyHomes(seed = 53): { x: number; z: number; y: number }[] {
  const rnd = mulberry32(seed), out: { x: number; z: number; y: number }[] = [];
  for (let i = 0; i < DRAGONFLIES_N; i++) {
    const seg = 1 + Math.floor(rnd() * (STREAM.length - 3)), a = STREAM[seg], b = STREAM[seg + 1], t = rnd();
    out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: 0.5 + rnd() * 0.8 });
  }
  return out;
}

/** A dragonfly, ~0.3 m: a thin long body (along +z), a round head, two pairs of pale wings across (along x). */
export function dragonflyGeometry(): THREE.BufferGeometry {
  const parts = [
    painted(new THREE.CylinderGeometry(0.012, 0.018, 0.26, 5).rotateX(Math.PI / 2).translate(0, 0, -0.06), BODY),
    painted(new THREE.SphereGeometry(0.03, 6, 4).translate(0, 0, 0.08), BODY_DARK),
    painted(new THREE.SphereGeometry(0.022, 5, 3).translate(0, 0, 0.11), BODY_DARK),
  ];
  for (const [z, w] of [[0.04, 0.15], [-0.01, 0.13]]) for (const side of [-1, 1]) {
    parts.push(painted(new THREE.SphereGeometry(1, 6, 2).scale(w / 2, 0.004, 0.025).translate((side * w) / 2 + side * 0.01, 0.015, z), WING));
  }
  const geo = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!;
  for (const p of parts) p.dispose();
  geo.computeVertexNormals();
  return geo;
}

/**
 * The dragonflies, one instanced mesh: each hovers about its home and darts off and back (the shader moves it by the
 * game's time, `uTime`: no work of the processor), its wings a blur of quick beats; turned the way it darts.
 */
export function buildDragonflies(scene: THREE.Scene, groundY: (x: number, z: number) => number) {
  const homes = dragonflyHomes(), geometry = dragonflyGeometry();
  const seeds = new Float32Array(homes.length);
  homes.forEach((_, i) => { seeds[i] = i * 7.31 + 1.7; });
  geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.1 });
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = 'uniform float uTime;\nattribute float aSeed;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      vec3 transformed = vec3(position);
      // the wings beat: a vertex far out to a side goes up and down quickly
      transformed.y += sin(uTime * 55.0 + aSeed) * 0.03 * smoothstep(0.03, 0.12, abs(position.x));
      // where it is about its home: a slow loop, and every few seconds a dart out and back
      float t = uTime * 0.6 + aSeed;
      float dart = smoothstep(0.0, 0.15, fract(t * 0.23)) * (1.0 - smoothstep(0.35, 0.6, fract(t * 0.23)));
      vec2 off = vec2(sin(t * 1.3), cos(t * 0.9)) * 0.6 + vec2(cos(aSeed), sin(aSeed)) * dart * 2.2;
      vec2 vel = vec2(cos(t * 1.3) * 1.3, -sin(t * 0.9) * 0.9) * 0.6 + vec2(cos(aSeed), sin(aSeed)) * 0.01;
      float h = atan(vel.x, vel.y);
      transformed.xz = mat2(cos(h), -sin(h), sin(h), cos(h)) * transformed.xz;
      transformed.xz += off;
      transformed.y += sin(t * 2.1) * 0.12;`);
  };
  material.customProgramCacheKey = () => 'forest-dragonflies';
  const mesh = new THREE.InstancedMesh(geometry, material, homes.length);
  mesh.name = 'forest-summer-dragonflies'; mesh.castShadow = false;
  const m = new THREE.Matrix4();
  // over the water, not over the stream's bed (under ?debug they flew under the surface: the forest's probe, 2026-12-13)
  homes.forEach((h, i) => mesh.setMatrixAt(i, m.compose(new THREE.Vector3(h.x, Math.max(groundY(h.x, h.z), WATER_Y) + h.y, h.z), new THREE.Quaternion(), new THREE.Vector3().setScalar(DRAGONFLY_SCALE))));
  // culled as a whole out of the picture: its sphere wide enough for the shader's darts (2.8 m at most) and loops
  mesh.computeBoundingSphere();
  mesh.boundingSphere!.radius += DART_REACH;
  scene.add(mesh);
  // drawn only with the heroine this near one of their homes (a dragonfly is a few pixels farther; the budget, 2026-12-13)
  const seen = (x: number, z: number) => homes.some((h) => Math.hypot(h.x - x, h.z - z) <= DRAGONFLIES_SEEN);
  return { mesh, homes, seen, dispose: () => { scene.remove(mesh); geometry.dispose(); material.dispose(); mesh.dispose(); } };
}
