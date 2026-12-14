import { describe, expect, it } from 'vitest';
import { DOOR_SPOT, FAMILY_ROOM, GIFT_PLACES, PARENT_PLACES, ROOM_BLOCKS, inFamilyRoom, resolveInRoom, roomParts, underFamilyRoom } from './family-room';
import { GROUND_R } from './look';

/** m: a walker's radius (src/game/player.ts). */
const R = 0.4;
const free = (p: { x: number; z: number }, radius = R) => {
  const q = { x: p.x, z: p.z };
  resolveInRoom(q, radius);
  return Math.hypot(q.x - p.x, q.z - p.z) < 1e-6;
};

describe('the room of the family house', () => {
  it('stands past the ground of the meadow', () => {
    expect(Math.hypot(FAMILY_ROOM.x, FAMILY_ROOM.z) - FAMILY_ROOM.half).toBeGreaterThan(GROUND_R + 22);
    expect(underFamilyRoom(FAMILY_ROOM.x, FAMILY_ROOM.z)).toBe(true);
    expect(inFamilyRoom(0, 0)).toBe(false);
  });

  it('leaves the door and the places of mum and dad free to stand at', () => {
    for (const p of [DOOR_SPOT, PARENT_PLACES.mom, PARENT_PLACES.dad]) {
      expect(inFamilyRoom(p.x, p.z)).toBe(true);
      expect(free(p, 0.3), JSON.stringify(p)).toBe(true);
    }
  });

  it('keeps the four places of the gifts apart, each on its own thing', () => {
    const all = Object.values(GIFT_PLACES);
    expect(all).toHaveLength(4);
    for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1);
  });

  it('keeps a walker inside the walls', () => {
    const p = { x: FAMILY_ROOM.x + 20, z: FAMILY_ROOM.z - 20 };
    resolveInRoom(p, R);
    expect(Math.abs(p.x - FAMILY_ROOM.x)).toBeLessThanOrEqual(FAMILY_ROOM.half - R + 1e-6);
    expect(Math.abs(p.z - FAMILY_ROOM.z)).toBeLessThanOrEqual(FAMILY_ROOM.half - R + 1e-6);
    for (const c of ROOM_BLOCKS) expect(inFamilyRoom(c.x, c.z)).toBe(true);
  });

  it('is built of parts that stay within the walls', () => {
    const { room, back } = roomParts(), parts = [...room, ...back];
    expect(back.length).toBeGreaterThan(0);
    for (const g of parts) {
      g.computeBoundingBox();
      const b = g.boundingBox!;
      expect(Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z)).toBeLessThanOrEqual(FAMILY_ROOM.half + 0.02);
      expect(b.min.y).toBeGreaterThanOrEqual(-0.02);
    }
    for (const g of parts) g.dispose();
  });
});
