import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { tuning } from '../../core/tuning';
import { angleDiff, damp } from '../../core/util';
import { cloudGeometry } from '../../game/meadow/meadow';
import { FLIGHT_S, STEER, caught, follow } from '../../game/star-flight';
import { COLLECT, DAILY_PLACES } from './collect';
import { flightCurve } from './ship';
import { BRIDGES, BRIDGE_W, CASTLE, ISLANDS, LEAP, MILL, MILLS, MYSTERY_SPOTS, NOOKS, OBSERVATORY, POTION_NOOK, POTION_WAY, RAIL, SHIP, SHRINE, leapAt } from './layout';
import { placeSkyClouds } from './life';
import { PUFF, buildScenery, placeRails, placeTrees } from './scenery';
import {
  AFTER_FINALE, PLANE_ARC, PLANE_BUTTON_R, PLANE_CAM, PLANE_FADE_BEYOND, PLANE_LAND, PLANE_RING_AT, PLANE_RING_OFF, STAND, planePath, planeRings,
} from './star-plane';
import { CLOUD_SEA, height, islandAt, lineDist, onGround } from './terrain';

type P = { x: number; y: number; z: number };
/** m: how far off everything she keeps, the plane's wing under her counted (1.35); how far the camera does. */
const HER = 1.6, CAMERA = 1;

/** What stands or hangs in the sky: how far (x, y, z) is from each, 0 or less - inside it. */
const rails = placeRails(), trees = placeTrees().trees, routes = [flightCurve(true).getPoints(80), flightCurve(false).getPoints(80)];
const upright = (p: P, c: { x: number; z: number }, r: number, top: number, bottom = -Infinity) =>
  Math.max(Math.hypot(p.x - c.x, p.z - c.z) - r, p.y - top, bottom - p.y);
const cloudBox = (() => { const g = cloudGeometry(); g.computeBoundingBox(); return g.boundingBox!; })();
const cloudR = Math.max(...[cloudBox.min.x, cloudBox.max.x, cloudBox.min.z, cloudBox.max.z].map(Math.abs));
/** The big puffs on the sea of clouds as they are built (./scenery.ts, ./cloud-look.ts): the middle, the reach and the top of each. */
const seaPuffs = (() => {
  const scene = new THREE.Scene(); buildScenery(scene);
  const mesh = scene.getObjectByName('cloud-puffs') as THREE.InstancedMesh, at = mesh.geometry.getAttribute('position');
  const m = new THREE.Matrix4(), v = new THREE.Vector3(), mid = new THREE.Vector3();
  scene.updateMatrixWorld(true);
  return Array.from({ length: mesh.count }, (_, k) => {
    mesh.getMatrixAt(k, m); m.premultiply(mesh.matrixWorld); mid.setFromMatrixPosition(m);
    let r = 0, top = -Infinity;
    for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(at, i).applyMatrix4(m); r = Math.max(r, Math.hypot(v.x - mid.x, v.z - mid.z)); top = Math.max(top, v.y); }
    return { x: mid.x, z: mid.z, r, top };
  });
})();
const SOLIDS: [string, (p: P) => number][] = [
  ['a big puff on the sea of clouds', (p) => Math.min(...seaPuffs.map((c) => upright(p, c, c.r, c.top)))],
  ...Object.entries({ ...ISLANDS, ...NOOKS, potion: POTION_NOOK }).map(([id, i]): [string, (p: P) => number] => [`the island ${id}`, (p) => upright(p, i, i.r, i.top + 0.4)]),
  ['a rail of clouds', (p) => Math.min(...rails.map((r) => Math.hypot(p.x - r.x, p.z - r.z) - PUFF.r * r.s > 4 ? 4
    : upright(p, r, PUFF.r * r.s, height(r.x, r.z) + (PUFF.lift + PUFF.half) * r.s)))],
  // a bridge, its rails and she who walks on it
  ...BRIDGES.map(([a, b]): [string, (p: P) => number] => [`the bridge ${a}-${b}`, (p) => Math.max(lineDist([ISLANDS[a], ISLANDS[b]], p.x, p.z) - BRIDGE_W / 2 - 1, p.y - 4)]),
  ['the path of the potion', (p) => Math.max(lineDist([POTION_WAY.from, POTION_WAY.to], p.x, p.z) - POTION_WAY.w / 2, p.y - 4)],
  ['the leap', (p) => Math.max(lineDist([leapAt(LEAP.deckFrom), leapAt(LEAP.fieldTo)], p.x, p.z) - LEAP.fieldW / 2, p.y - 4)],
  ['the castle', (p) => upright(p, CASTLE, CASTLE.r * 1.5, CASTLE.top + 1.5)],
  ['the observatory', (p) => upright(p, OBSERVATORY, OBSERVATORY.domeR + 0.3, ISLANDS.observatory.top + OBSERVATORY.towerH + OBSERVATORY.domeR + 4)],   // and the Star over its dome
  ...MILLS.map((m, k): [string, (p: P) => number] => [`the windmill ${k}`, (p) => upright(p, m, MILL.wingR + 1, ISLANDS.mills.top + MILL.towerH + MILL.wingR + 1)]),
  ['the airship', (p) => Math.min(...routes.flat().map((s) => upright(p, s, SHIP.len / 2 + 1, s.y + SHIP.top + 1, s.y - 2)))],
  ['a tree', (p) => Math.min(...trees.map((t) => upright(p, t, 2.2 * t.s, height(t.x, t.z) + 6 * t.s)))],
  ['the stand', (p) => upright(p, STAND, STAND.r + 0.1, ISLANDS.observatory.top + STAND.h)],
  // the clouds drift along x with the wind: one is kept off wherever on its lane it is
  ...placeSkyClouds().map((c, k): [string, (p: P) => number] => [`the cloud ${k} (${c.kind})`, (p) => {
    const r = cloudR * c.scale, aside = c.speed ? Math.abs(p.z - c.pos.z) : Math.hypot(p.x - c.pos.x, p.z - c.pos.z);
    return Math.max(aside - r, p.y - c.pos.y - cloudBox.max.y * c.scale, c.pos.y + cloudBox.min.y * c.scale - p.y);
  }]),
];

/** The flight at the stick `side`: her places and the camera's, as src/game/star-flight-play.ts and src/game/camera.ts move them. */
function fly(side: (u: number) => number, each: (u: number, her: P, cam: P) => void) {
  let o = 0, yaw = planePath.placeOf(0, 0).heading + Math.PI;
  for (let t = 0; t <= FLIGHT_S; t += 1 / 30) {
    const u = t / FLIGHT_S;
    o = follow(o, side(u), 1 / 30);
    const p = planePath.placeOf(u, o);
    yaw += angleDiff(p.heading + Math.PI, yaw) * damp(4, 1 / 30);
    for (const pitch of [0.3, 0.36, 0.8]) {
      const y = p.y + 1.5 + Math.sin(pitch) * PLANE_CAM, x = p.x + Math.sin(yaw) * Math.cos(pitch) * PLANE_CAM, z = p.z + Math.cos(yaw) * Math.cos(pitch) * PLANE_CAM;
      each(u, p, { x, y: Math.max(y, height(x, z) + 0.8), z });
    }
  }
}

describe('the paper plane of the islands (./star-plane.ts)', () => {
  it('neither she nor the camera goes into an island, a bridge, the castle, the tower, the airship or a cloud, steered to either side or not at all', () => {
    for (const side of [-1, 0, 1]) {
      const bad = new Set<string>();
      fly(() => side, (u, her, cam) => {
        // the first and the last metres are by the stand, on the open ground
        const by = Math.hypot(her.x - PLANE_LAND.x, her.z - PLANE_LAND.z) < 5 || Math.hypot(her.x - STAND.x, her.z - STAND.z) < 3;
        for (const [name, far] of SOLIDS) {
          if (!by && far(her) < HER) bad.add(`she by ${name} at u ${u.toFixed(2)}: ${far(her).toFixed(1)}`);
          if (far(cam) < (by ? 0.2 : CAMERA)) bad.add(`the camera by ${name} at u ${u.toFixed(2)}: ${far(cam).toFixed(1)}`);
        }
      });
      expect([...bad], `the stick at ${side}`).toEqual([]);
    }
  });

  it('an edge under her does not drop her: the way up and down is smooth, never lower than her landing', () => {
    let last: P | null = null;
    fly(() => 0, (u, her) => {
      if (last) expect(Math.abs(her.y - last.y), `u ${u.toFixed(2)}`).toBeLessThan(0.45);
      expect(her.y).toBeGreaterThan(ISLANDS.observatory.top + 0.3);
      last = { ...her };
    });
    expect(CLOUD_SEA).toBeLessThan(-10);
    // the puffs she flies over are the ones the world builds: heaps on the sea, all of them well under the way
    expect(seaPuffs.length).toBeGreaterThan(40);
    expect(Math.max(...seaPuffs.map((c) => c.top))).toBeGreaterThan(CLOUD_SEA + 5);
    expect(Math.max(...seaPuffs.map((c) => c.top))).toBeLessThan(ISLANDS.observatory.top - 10);
  });

  it('she lands on the island, inside its rail and off everything on it, and a glide down never leaves the island', () => {
    const end = planePath.arcAt(1), isle = ISLANDS.observatory;
    expect(Math.hypot(end.x - PLANE_LAND.x, end.z - PLANE_LAND.z)).toBeLessThan(0.01);
    expect(onGround(end.x, end.z)).toBe(true);
    expect(height(end.x, end.z)).toBeGreaterThan(CLOUD_SEA + 10);
    // a cross nearer than PLANE_FADE_BEYOND glides straight down: all of that round is ground inside the rail; farther - the white fade
    expect(isle.r - RAIL - Math.hypot(end.x - isle.x, end.z - isle.z)).toBeGreaterThan(0.6);
    for (let a = 0; a < 6.28; a += 0.1) expect(islandAt(end.x + Math.sin(a) * PLANE_FADE_BEYOND, end.z + Math.cos(a) * PLANE_FADE_BEYOND)).toBe('observatory');
    expect(Math.hypot(end.x - STAND.x, end.z - STAND.z), 'by the stand, beside it').toBeLessThan(PLANE_BUTTON_R);
    expect(Math.hypot(end.x - STAND.x, end.z - STAND.z)).toBeGreaterThan(STAND.r + 0.8);
    for (const t of trees) expect(Math.hypot(end.x - t.x, end.z - t.z)).toBeGreaterThan(1.5);
  });

  it('the rings pull her from side to side: without steering at most half, steered to each all of them, none inside anything', () => {
    expect(PLANE_RING_OFF.filter((r) => caught(0, r)).length).toBeLessThanOrEqual(PLANE_RING_OFF.length / 2);
    expect(PLANE_RING_OFF.every((r) => Math.abs(r) <= STEER && caught(r, r))).toBe(true);
    expect(planeRings()).toHaveLength(PLANE_RING_AT.length);
    for (const r of planeRings()) for (const [name, far] of SOLIDS) expect(far(r), `the ring at u ${r.u} and ${name}`).toBeGreaterThan(HER);
  });

  it('the stand is on open ground, off the way, the finds, the stars and the trees, in reach of the shrine', () => {
    expect(PLANE_ARC[0].slice(0, 2)).toEqual([STAND.x, STAND.z]);
    expect(Math.hypot(STAND.x - SHRINE.x, STAND.z - SHRINE.z)).toBeLessThan(10);
    expect(Math.abs(STAND.x)).toBeGreaterThan(BRIDGE_W);
    for (const s of MYSTERY_SPOTS) expect(Math.hypot(s.x - STAND.x, s.z - STAND.z)).toBeGreaterThan(PLANE_BUTTON_R + 1);
    for (const s of [...COLLECT.items, ...DAILY_PLACES]) for (const p of [STAND, PLANE_LAND]) expect(Math.hypot(s.x - p.x, s.z - p.z)).toBeGreaterThan(2);
    for (const t of trees) expect(Math.hypot(t.x - STAND.x, t.z - STAND.z)).toBeGreaterThan(2.2 * t.s + STAND.r);
  });

  it('after the finale she stands on the island, the tower behind the camera\'s back and nothing between her and the stand', () => {
    const p = AFTER_FINALE, d = Math.hypot(STAND.x - p.x, STAND.z - p.z), ux = (STAND.x - p.x) / d, uz = (STAND.z - p.z) / d;
    expect(islandAt(p.x, p.z)).toBe('observatory');
    for (let s = -tuning.camDist - 0.5; s <= d; s += 0.25) {
      const x = p.x + ux * s, z = p.z + uz * s;
      expect(Math.hypot(OBSERVATORY.x - x, OBSERVATORY.z - z), `${s} m on: the tower`).toBeGreaterThan(OBSERVATORY.domeR);
      for (const t of trees) expect(Math.hypot(t.x - x, t.z - z), `${s} m on: a tree`).toBeGreaterThan(1.2);
    }
  });
});
