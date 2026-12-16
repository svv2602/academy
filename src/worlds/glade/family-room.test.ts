import { describe, expect, it } from 'vitest';
import { ARMCHAIR_STEP, DOOR_IN, DOOR_SPOT, FAMILY_ROOM, GIFT_PLACES, PARENT_PLACES, ROOM_BLOCKS, WORLD_PICTURE, WORLD_PICTURES, WORLD_PICTURE_PLACES, atRoomDoor, inFamilyRoom, resolveInRoom, roomParts, supperParts, underFamilyRoom } from './family-room';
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
    // the armchair is a thing to sit in, its place is under its seat: not a place to walk to
    for (const p of [DOOR_SPOT, PARENT_PLACES.mom, PARENT_PLACES.dad, PARENT_PLACES.kitchen]) {
      expect(inFamilyRoom(p.x, p.z)).toBe(true);
      expect(free(p, 0.3), JSON.stringify(p)).toBe(true);
    }
  });

  it('has a free place in front of the armchair where the one who sits in it stands up to speak (not in the chair)', () => {
    const a = PARENT_PLACES.armchair, to = { x: a.x + ARMCHAIR_STEP.x, z: a.z + ARMCHAIR_STEP.z };
    expect(inFamilyRoom(to.x, to.z)).toBe(true);
    expect(free(to, 0.3), JSON.stringify(to)).toBe(true);
  });

  it('keeps the four places of the gifts apart, each on its own thing', () => {
    const all = Object.values(GIFT_PLACES);
    expect(all).toHaveLength(4);
    for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1);
  });

  it('keeps five places of the walls free for the pictures of the worlds', () => {
    expect(WORLD_PICTURE_PLACES).toHaveLength(5);
    const { room, back } = roomParts(), parts = [...room, ...back];
    for (const place of WORLD_PICTURE_PLACES) {
      // the place as a thin box before its wall: no thing of the room in it (the wall itself and its beams lie behind)
      const n = { x: Math.sin(place.ry), z: Math.cos(place.ry) }, c = { x: place.x - FAMILY_ROOM.x + n.x * 0.09, z: place.z - FAMILY_ROOM.z + n.z * 0.09 };
      const half = { x: Math.abs(n.z) * WORLD_PICTURE.w / 2 + Math.abs(n.x) * 0.05, y: WORLD_PICTURE.h / 2, z: Math.abs(n.x) * WORLD_PICTURE.w / 2 + Math.abs(n.z) * 0.05 };
      const hit = parts.filter((g) => {
        g.computeBoundingBox();
        const b = g.boundingBox!;
        return b.min.x < c.x + half.x && b.max.x > c.x - half.x && b.min.y < place.y + half.y && b.max.y > place.y - half.y && b.min.z < c.z + half.z && b.max.z > c.z - half.z;
      });
      expect(hit, JSON.stringify(place)).toHaveLength(0);
    }
    for (const g of parts) g.dispose();
  });

  it('hangs a picture at its own place once its world is passed, within the place', () => {
    const count = (p: ReturnType<typeof roomParts>) => p.room.length + p.back.length;
    const bare = count(roomParts());
    for (const [i, world] of WORLD_PICTURES.entries()) {
      const one = roomParts([world]), place = WORLD_PICTURE_PLACES[i];
      expect(count(one), world).toBeGreaterThan(bare);
      // the parts it added, all before its wall within the place's frame
      const added = one.room.slice(one.room.length - (count(one) - bare));
      for (const g of added) {
        g.computeBoundingBox();
        const b = g.boundingBox!, along = Math.abs(Math.sin(place.ry)) > 0.5 ? [b.min.z, b.max.z, place.z - FAMILY_ROOM.z] : [b.min.x, b.max.x, place.x - FAMILY_ROOM.x];
        expect(along[0], world).toBeGreaterThanOrEqual(along[2] - WORLD_PICTURE.w / 2 - 1e-6);
        expect(along[1], world).toBeLessThanOrEqual(along[2] + WORLD_PICTURE.w / 2 + 1e-6);
        expect(b.min.y, world).toBeGreaterThanOrEqual(place.y - WORLD_PICTURE.h / 2 - 1e-6);
        expect(b.max.y, world).toBeLessThanOrEqual(place.y + WORLD_PICTURE.h / 2 + 1e-6);
      }
    }
  });

  it('takes its door from the point a day at home begins at, inside the door wall', () => {
    expect(DOOR_SPOT.x).toBe(FAMILY_ROOM.x);
    expect(DOOR_SPOT.z).toBeCloseTo(FAMILY_ROOM.z + FAMILY_ROOM.half - DOOR_IN);
    expect(atRoomDoor(DOOR_SPOT.x, DOOR_SPOT.z)).toBe(true);
    expect(atRoomDoor(FAMILY_ROOM.x, FAMILY_ROOM.z)).toBe(false);
  });

  it('lays three plates on the table, its middle left free', () => {
    const t = GIFT_PLACES.table, parts = supperParts();
    expect(parts).toHaveLength(9);
    for (const g of parts) {
      g.computeBoundingBox();
      const b = g.boundingBox!, x = (b.min.x + b.max.x) / 2 - (t.x - FAMILY_ROOM.x), z = (b.min.z + b.max.z) / 2 - (t.z - FAMILY_ROOM.z);
      expect(Math.hypot(x, z)).toBeGreaterThan(0.35);
      expect(Math.hypot(x, z)).toBeLessThan(0.5);
      expect(b.min.y).toBeGreaterThan(0.75);
      g.dispose();
    }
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
