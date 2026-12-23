/** The fields between the lands (./look/fields.ts): groups by the ways between the friends, the grass, the horizon. */
import { describe, expect, it } from 'vitest';
import { GATHER } from './gather';
import { CLOCK, FAN_SPOT, HOMES, HOUSE, LANDS, RADIUS, RINK, RINK_FAR, SCALES_AT, YARD_R } from './layout';
import { PLANT_AT } from './sapling';
import { OFF, trailOf } from './tracks';
import { Batch } from './look/batch';
import { FLOWER_CAP, GRASS_R, GROVES_FROM, OFF_WAY, TUFT_CAP, WAYS, groupThings, horizon, meadowPlaces, toWay, wayGroups } from './look/fields';
import { onPath } from './look/ground';
import { free } from './look/more';
import { houseHides } from './scenery';

describe('the fields between the lands', () => {
  const groups = wayGroups();
  it('groups along every way between neighbouring friends, the ways themselves left open', () => {
    for (let way = 0; way < WAYS.length; way++) expect(groups.filter((g) => g.way === way).length, WAYS[way].join(' - ')).toBeGreaterThanOrEqual(3);
    for (const g of groups) {
      for (let way = 0; way < WAYS.length; way++) expect(toWay(g.x, g.z, way)).toBeGreaterThanOrEqual(OFF_WAY);
      expect(free(g.x, g.z, 1.1), `${g.x},${g.z}`).toBe(true);
      expect(Math.hypot(g.x, g.z)).toBeGreaterThan(YARD_R + 1.5);
      for (const h of Object.values(HOMES)) expect(Math.hypot(g.x - h.x, g.z - h.z)).toBeGreaterThan(3);
    }
  });
  it('the way from the desert to the polar land has no stretch of 8 m without a group', () => {
    const a = HOMES.povilna, b = HOMES.kovzanchyk, len = Math.hypot(b.x - a.x, b.z - a.z);
    const along = groups.filter((g) => g.way === 3).map((g) => ((g.x - a.x) * (b.x - a.x) + (g.z - a.z) * (b.z - a.z)) / len).sort((x, y) => x - y);
    let last = 6;
    for (const d of [...along, len - 6]) { expect(d - last).toBeLessThan(8); last = Math.max(last, d); }
  });
  it('the grass and the flowers: none on a path, and no spot with more near it than its pool holds', () => {
    const { tufts, flowers } = meadowPlaces();
    for (const t of [...tufts, ...flowers]) expect(onPath(t.x, t.z)).toBe(false);
    for (let x = -RADIUS; x <= RADIUS; x += 6) for (let z = -RADIUS; z <= RADIUS; z += 6) {
      const near = (list: typeof tufts) => list.filter((t) => Math.hypot(t.x - x, t.z - z) <= GRASS_R).length;
      expect(near(tufts)).toBeLessThanOrEqual(TUFT_CAP);
      expect(near(flowers)).toBeLessThanOrEqual(FLOWER_CAP);
    }
    // the open grass between the desert and the polar land is grown over
    expect(tufts.filter((t) => Math.hypot(t.x, t.z - 26) < 8).length).toBeGreaterThan(60);
  });
  it('the hills and the groves stand beyond where she walks', () => {
    for (const q of horizon()) {
      const p = q.geometry().getAttribute('position');
      for (let i = 0; i < p.count; i++) expect(Math.hypot(p.getX(i), p.getZ(i))).toBeGreaterThan(GROVES_FROM - 2.5);
    }
    expect(Math.min(...Object.values(LANDS).map((l) => GROVES_FROM - Math.hypot(l.x, l.z)))).toBeGreaterThan(0);
  });
});

describe('the keeper\'s house between the camera and her', () => {
  const eye = (x: number, z: number) => ({ x, y: 4, z });
  const her = (x: number, z: number) => ({ x, y: 0, z });
  it('gives way when she runs behind it, and when the camera would be inside', () => {
    expect(houseHides(eye(HOUSE.x, HOUSE.z + 6), her(HOUSE.x, HOUSE.z - 3))).toBe(true);
    expect(houseHides(eye(HOUSE.x, HOUSE.z), her(HOUSE.x + 6, HOUSE.z))).toBe(true);
  });
  it('stays when she is in front of it or beside it', () => {
    expect(houseHides(eye(HOUSE.x, HOUSE.z + 10), her(HOUSE.x, HOUSE.z + 4))).toBe(false);
    expect(houseHides(eye(HOUSE.x + 9, HOUSE.z + 6), her(HOUSE.x + 7, HOUSE.z - 1))).toBe(false);
  });
});

describe('the groups of the ways keep out of the deeds', () => {
  const stops: { x: number; z: number; r: number }[] = [];
  for (const g of wayGroups()) groupThings(new Batch(), (x, z, r) => { stops.push({ x, z, r }); }, g);
  const clear = (x: number, z: number, what: string, by = 0.6) => {
    // an expect on a miss only: one a point and thing ran into the test's time limit on a busy machine
    for (const s of stops) if (!(Math.hypot(x - s.x, z - s.z) > s.r + by)) expect.fail(`${what} at ${x.toFixed(1)},${z.toFixed(1)} is in a thing of the ways`);
  };
  const walk = (a: { x: number; z: number }, b: { x: number; z: number }, what: string) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z));
    for (let i = 0; i <= n; i++) clear(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, what);
  };
  it('the trails of the tracks, every day\'s', () => {
    for (let seed = 0; seed < 400; seed++) {
      const line = trailOf(HOMES.burmylo, seed);
      for (let i = 1; i < line.length; i++) walk(line[i - 1], line[i], `trail ${seed}`);
      const [a, b] = line.slice(-2), len = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
      // the finds a branch off the trail, the cards past its end and the animal beside them
      for (const p of line.slice(1)) for (const side of [-OFF, OFF]) clear(p.x + dz * side, p.z - dx * side, `find ${seed}`, 0.2);
      walk(b, { x: b.x + dx * 3.5, z: b.z + dz * 3.5 }, `cards ${seed}`);
    }
  });
  it('the places of the tasks, the feathers and the animals of the finale', () => {
    for (const p of [SCALES_AT, PLANT_AT, CLOCK, RINK, RINK_FAR]) clear(p.x, p.z, 'a deed', 2);
    for (const a of GATHER) walk({ x: a.at.x, z: a.at.z }, FAN_SPOT, `gathering ${a.id}`);
  });
});
