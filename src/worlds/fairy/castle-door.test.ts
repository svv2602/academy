// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { DOOR_R, LEAVES, OPEN_SHARE, garlandPlaces, irisGeometry, irisPositions, castleCamDist } from './castle-door';
import { CASTLE_BOX, CASTLE_DOOR, CASTLE_KEEP, CASTLE_WALLS } from './layout';
import { DEER_AT, QUEEN_AT, STUMP, TALK_R } from './crown';

/** How many leaves lie over the door's point (x, y from its middle), the hole at `share`. */
function covering(x: number, y: number, share: number): number {
  const p = irisPositions(share), leafVerts = p.length / 3 - LEAVES * 6;
  let n = 0;
  for (let v = 0; v < leafVerts; v += 3) {
    const at = (k: number) => [p[(v + k) * 3], p[(v + k) * 3 + 1]];
    const [a, b, c] = [at(0), at(1), at(2)];
    const side = (u: number[], w: number[]) => (w[0] - u[0]) * (y - u[1]) - (w[1] - u[1]) * (x - u[0]);
    const s = [side(a, b), side(b, c), side(c, a)];
    if (s.every((d) => d > 1e-6) || s.every((d) => d < -1e-6)) n++;
  }
  return n;
}
const points = (r: number) => Array.from({ length: 71 }, (_, i) => ({ x: r * Math.cos((i + 0.37) / 71 * 2 * Math.PI), y: r * Math.sin((i + 0.37) / 71 * 2 * Math.PI) }));

describe('the round door of the castle', () => {
  it('shut, six leaves tile the whole door, one over each point', () => {
    for (const r of [0.05, 0.3, 0.6, 0.9, 0.97]) for (const p of points(r * DOOR_R)) expect(covering(p.x, p.y, 0), `r ${r}`).toBeLessThanOrEqual(1);
    const shut = points(0.7).map((p) => covering(p.x, p.y, 0));
    expect(shut.filter((n) => n === 1).length).toBeGreaterThan(65);
  });

  it('opening, the hole is clear and the ring round it covered', () => {
    for (const share of [0.3, 0.6, OPEN_SHARE]) {
      for (const p of points(share * DOOR_R * 0.97)) expect(covering(p.x, p.y, share), `hole at ${share}`).toBe(0);
      const rim = points(0.985 * DOOR_R).map((p) => covering(p.x, p.y, share));
      expect(rim.filter((n) => n === 1).length, `rim at ${share}`).toBeGreaterThan(60);
    }
  });

  it('turns every triangle to the front, or it is not drawn', () => {
    for (const share of [0, 0.4, OPEN_SHARE]) {
      const p = irisPositions(share);
      for (let i = 0; i < p.length; i += 9) {
        const area = (p[i + 3] - p[i]) * (p[i + 7] - p[i + 1]) - (p[i + 4] - p[i + 1]) * (p[i + 6] - p[i]);
        expect(area, `share ${share}, triangle ${i / 9}`).toBeGreaterThan(-1e-6);
      }
    }
  });

  it('is one painted geometry, never past the ring', () => {
    const g = irisGeometry();
    expect(g.getAttribute('color').count).toBe(g.getAttribute('position').count);
    for (const share of [0, 0.5, OPEN_SHARE]) {
      const p = irisPositions(share);
      for (let i = 0; i < p.length; i += 3) expect(Math.hypot(p[i], p[i + 1])).toBeLessThan(DOOR_R + 0.05);
    }
  });

  it('lets her walk up to the door: the button before the wall, clear of the residents and the stump', () => {
    const at = { x: CASTLE_DOOR.x, z: CASTLE_DOOR.stand };
    for (const c of CASTLE_WALLS) expect(Math.hypot(at.x - c.x, at.z - c.z)).toBeGreaterThan(c.r + 0.45);
    for (const who of [QUEEN_AT, DEER_AT, STUMP]) expect(Math.hypot(at.x - who.x, at.z - who.z)).toBeGreaterThan(TALK_R + 2.2);
  });

  it('holds her off every wall by CASTLE_KEEP, no gap round the castle', () => {
    const B = CASTLE_BOX, k = CASTLE_KEEP - 0.3;
    const free = (x: number, z: number) => CASTLE_WALLS.every((c) => Math.hypot(x - c.x, z - c.z) >= c.r + 0.45);
    for (let x = B.x0; x <= B.x1; x += 0.1) for (const z of [B.z1 + k, B.z1, B.z0, B.z0 - k]) expect(free(x, z), `${x} ${z}`).toBe(false);
    for (let z = B.z0; z <= B.z1; z += 0.1) for (const x of [B.x0 - k, B.x0, B.x1, B.x1 + k]) expect(free(x, z), `${x} ${z}`).toBe(false);
  });

  it('keeps the camera out of the walls, and leaves it alone elsewhere', () => {
    const B = CASTLE_BOX, z = B.z1 + CASTLE_KEEP;
    for (let yaw = 0; yaw < 6.3; yaw += 0.1) {
      for (const x of [-18.4, -13, -4, 2.4]) {
        const d = castleCamDist(x, z, yaw, 0.36, 6.2) * Math.cos(0.36);
        const cx = x + Math.sin(yaw) * d, cz = z + Math.cos(yaw) * d;
        expect(cx > B.x0 && cx < B.x1 && cz > B.z0 && cz < B.z1, `${x} ${yaw}`).toBe(false);
      }
    }
    expect(castleCamDist(-13, z, 0, 0.36, 6.2)).toBe(6.2);       // behind her, away from the wall
    expect(castleCamDist(-7.2, -46.5, Math.PI, 0.36, 6.2)).toBe(6.2);   // by the queen
  });

  it('hangs its garland along the front', () => {
    const p = garlandPlaces();
    expect(p.length).toBe(18);
    for (const l of p) { expect(l.x).toBeGreaterThan(-16.4); expect(l.x).toBeLessThan(0.4); expect(l.y).toBeGreaterThan(3); }
  });
});
