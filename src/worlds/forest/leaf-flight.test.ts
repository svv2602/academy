import { describe, expect, it } from 'vitest';
import { angleDiff, damp } from '../../core/util';
import { FLIGHT_S, STEER, caught, follow } from '../../game/star-flight';
import { ALTAR, MYSTERY_SPOTS, SPAWN, STREAM, STREAM_HALF, ZONES } from './layout';
import { tuning } from '../../core/tuning';
import { AFTER_FINALE, LEAF_ARC, LEAF_BUTTON_R, LEAF_CAM, LEAF_RING_AT, LEAF_RING_OFF, STUMP, leafPath, leafRings } from './leaf-flight';
import { placeTrees } from './scenery';
import { height, pathDist, streamDist } from './terrain';

/** The crowns as they stand (./scenery.ts): a spruce wider and taller than a leafy tree, the grove's 1.35 times larger. */
const crowns = placeTrees().trees.map((t, i) => {
  const grove = Math.hypot(t.x - ZONES.grove.x, t.z - ZONES.grove.z) < 16 * 1.6, s = grove ? t.s * 1.35 : t.s, spruce = !grove && i % 3 === 0;
  return { x: t.x, z: t.z, r: (spruce ? 3.1 : 2.1) * s, top: height(t.x, t.z) + (spruce ? 8.5 : 7) * s };
});
const inCrown = (x: number, y: number, z: number) => crowns.find((c) => y < c.top && Math.hypot(c.x - x, c.z - z) < c.r);

/** The flight at `side` (-1..1 of the stick): her places and the camera's, as ./star-flight-play.ts and src/game/camera.ts move them. */
function fly(side: (u: number) => number) {
  const bad: string[] = [];
  let o = 0, yaw = leafPath.placeOf(0, 0).heading + Math.PI;
  for (let t = 0; t <= FLIGHT_S; t += 1 / 60) {
    const u = t / FLIGHT_S;
    o = follow(o, side(u), 1 / 60);
    const p = leafPath.placeOf(u, o);
    yaw += angleDiff(p.heading + Math.PI, yaw) * damp(4, 1 / 60);
    const cam = { x: p.x + Math.sin(yaw) * Math.cos(0.36) * LEAF_CAM, y: p.y + 1.5 + Math.sin(0.36) * LEAF_CAM, z: p.z + Math.cos(yaw) * Math.cos(0.36) * LEAF_CAM };
    // the first and last metres are by the stump, on the open ground
    if (inCrown(p.x, p.y + 0.8, p.z)) bad.push(`she at u ${u.toFixed(2)} (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)})`);
    if (inCrown(cam.x, cam.y, cam.z)) bad.push(`the camera at u ${u.toFixed(2)} (${cam.x.toFixed(1)}, ${cam.y.toFixed(1)}, ${cam.z.toFixed(1)})`);
  }
  return bad;
}

describe('the leaf of the forest (./leaf-flight.ts)', () => {
  it('after the finale she stands on dry ground (clear of the obstacles: the block `flights` of tools/shot.mjs), the altar and the Emerald over it behind the camera', () => {
    const p = AFTER_FINALE, d = Math.hypot(STUMP.x - p.x, STUMP.z - p.z);
    expect(streamDist(p.x, p.z), 'not in the stream').toBeGreaterThan(STREAM_HALF + 2);
    // how far the altar lies behind her along the way to the leaf: past the camera, its disc (1.2 m) and more
    expect(((ALTAR.x - p.x) * (STUMP.x - p.x) + (ALTAR.z - p.z) * (STUMP.z - p.z)) / d).toBeLessThan(-(tuning.camDist + 1.5));
  });

  it('after the finale she stands with no trunk on the first 14 m of the sparkles (src/game/guide.ts) nor behind her, before the camera', () => {
    const p = AFTER_FINALE, d = Math.hypot(STUMP.x - p.x, STUMP.z - p.z), ux = (STUMP.x - p.x) / d, uz = (STUMP.z - p.z) / d;
    for (let s = -6.2; s <= 14; s += 0.25) for (const t of placeTrees().trees) {
      expect(Math.hypot(t.x - p.x - ux * s, t.z - p.z - uz * s), `${s} m on: the tree at ${t.x.toFixed(1)}, ${t.z.toFixed(1)}`).toBeGreaterThan(1.2);
    }
  });


  it('neither she nor the camera goes into a crown, steered to either side or not at all', () => {
    for (const side of [-1, 0, 1]) expect(fly(() => side), `the stick at ${side}`).toEqual([]);
  });

  it('out high over the tops, back low over the stream', () => {
    const over = (u: number) => { const p = leafPath.arcAt(u); return p.y - height(p.x, p.z); };
    expect(over(0.35)).toBeGreaterThan(10);
    for (const u of [0.62, 0.7, 0.8]) {
      const p = leafPath.arcAt(u);
      expect(over(u), `u ${u}`).toBeLessThan(4);
      expect(streamDist(p.x, p.z), `u ${u}`).toBeLessThan(2);
    }
    expect(STREAM.length).toBeGreaterThan(2);
  });

  it('the rings pull her from side to side: without steering at most half, steered to each all of them', () => {
    expect(LEAF_RING_OFF.filter((r) => caught(0, r)).length).toBeLessThanOrEqual(LEAF_RING_OFF.length / 2);
    expect(LEAF_RING_OFF.every((r) => Math.abs(r) <= STEER && caught(r, r))).toBe(true);
    expect(leafRings()).toHaveLength(LEAF_RING_AT.length);
    for (const r of leafRings()) expect(inCrown(r.x, r.y, r.z), `the ring at u ${r.u}`).toBeUndefined();
  });

  it('the stump stands on open ground by where she comes, off the path, the stream and the stars, no tree before it', () => {
    expect(Math.hypot(STUMP.x - SPAWN.x, STUMP.z - SPAWN.z)).toBeLessThan(14);
    expect(pathDist(STUMP.x, STUMP.z)).toBeGreaterThan(STUMP.r + 2);
    expect(streamDist(STUMP.x, STUMP.z)).toBeGreaterThan(3);
    for (const s of MYSTERY_SPOTS) expect(Math.hypot(s.x - STUMP.x, s.z - STUMP.z)).toBeGreaterThan(LEAF_BUTTON_R + 1);
    for (const c of crowns) {
      const dx = STUMP.x - SPAWN.x, dz = STUMP.z - SPAWN.z;
      const k = Math.max(0, Math.min(1, ((c.x - SPAWN.x) * dx + (c.z - SPAWN.z) * dz) / (dx * dx + dz * dz)));
      expect(Math.hypot(c.x - SPAWN.x - dx * k, c.z - SPAWN.z - dz * k), `a tree at ${c.x.toFixed(1)}, ${c.z.toFixed(1)}`).toBeGreaterThan(c.r);
    }
  });

  it('it comes down where it took off', () => {
    const end = leafPath.arcAt(1);
    expect(Math.hypot(end.x - STUMP.x, end.z - STUMP.z)).toBeLessThan(LEAF_BUTTON_R);
    expect(LEAF_ARC[0].slice(0, 2)).toEqual([STUMP.x, STUMP.z]);
  });
});
