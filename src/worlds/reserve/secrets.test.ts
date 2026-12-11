/** The places of the reserve's secrets (./secrets.ts, PLAY-07): in their lands, inside the edge, off the residents and the deeds. */
import { describe, expect, it } from 'vitest';
import { CLOCK, HOMES, KHOVRASHOK, RADIUS, RINK, RINK_FAR, SCALES_AT, landOf, type Place } from './layout';
import { CHEST_FRONT, MOUND, DUNE_FRONT, FLOE, HOLES, MIRAGE_AT, NEST, NEST_STAND, RESERVE_SECRETS, SECRET_HOW, SECRET_LINE } from './secrets';
import { strings } from './strings';

const d = (a: Place, b: Place) => Math.hypot(a.x - b.x, a.z - b.z);
describe('the secrets of the reserve', () => {
  it('four, each with its way, its place and its word', () => {
    expect(RESERVE_SECRETS).toHaveLength(4);
    for (const s of RESERVE_SECRETS) { expect(SECRET_HOW[s]).toMatch(/^(act|walk)$/); expect((strings.table.uk as Record<string, string>)[SECRET_LINE[s]], s).toBeTruthy(); }
  });
  it('each in its land, inside the edge, clear of the residents, the pet and the deeds', () => {
    const places: [string, Place, string][] = [['chest', CHEST_FRONT, 'steppe'], ['floe', FLOE, 'polar'], ['nest', NEST_STAND, 'shore'], ['dune', DUNE_FRONT, 'desert']];
    const others: Place[] = [...Object.values(HOMES), KHOVRASHOK, CLOCK, RINK, RINK_FAR, SCALES_AT];
    for (const [name, p, land] of places) {
      expect(landOf(p.x, p.z), name).toBe(land);
      expect(Math.hypot(p.x, p.z), name).toBeLessThan(RADIUS - 2);
      for (const o of others) expect(d(p, o), `${name} by ${JSON.stringify(o)}`).toBeGreaterThan(3);
    }
    expect(d(CHEST_FRONT, MOUND)).toBeGreaterThan(3.6 + 0.3);   // off the mound (its collider, ./scenery.ts)
    for (const h of HOLES) expect(d(h, FLOE)).toBeLessThan(3.5);
    expect(d(NEST_STAND, NEST)).toBeLessThan(3.5);
    expect(Math.hypot(MIRAGE_AT.x, MIRAGE_AT.z)).toBeLessThan(RADIUS);
  });
});
