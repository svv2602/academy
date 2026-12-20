/**
 * The hub's wicket of «Заповідник» (./layout.ts RESERVE_WAY, the customer 2026-12-20): at the glade's edge between the
 * arches of the sea and the sweets, clear of the arches, the glade's wicket, the garden's beds, the fir and the glade's
 * bushes and rocks; it stands only with the reserve listed and the Sky Islands done.
 */
import { describe, expect, it } from 'vitest';
import { GARDEN_BEDS } from '../../game/garden';
import { bedAt } from './garden-look';
import { placeGlade } from './glade-look';
import { PORTALS, RADIUS, RESERVE_WAY, RESERVE_WAY_ARRIVAL, WICKET, arrivalAt, reserveWayStands } from './layout';
import { firAt } from './winter-look';

const away = (p: { x: number; z: number }, q: { x: number; z: number } = RESERVE_WAY) => Math.hypot(p.x - q.x, p.z - q.z);

describe('the wicket of the reserve in the hub', () => {
  it('stands inside the glade, half way between the arches of the sea and the sweets', () => {
    expect(Math.hypot(RESERVE_WAY.x, RESERVE_WAY.z)).toBeLessThan(RADIUS - 2);
    expect(away(PORTALS[2])).toBeCloseTo(away(PORTALS[3]), 6);
    for (const p of PORTALS) expect(away(p)).toBeGreaterThan(4);
    for (let i = 0; i < PORTALS.length; i++) expect(away(arrivalAt(i))).toBeGreaterThan(4);
    expect(away(WICKET)).toBeGreaterThan(8);
  });

  it('is off the beds, the fir and the bushes and rocks of the glade; she arrives in front of it, facing the Tree', () => {
    GARDEN_BEDS.forEach((_, i) => expect(away(bedAt(i))).toBeGreaterThan(3));
    expect(away(firAt())).toBeGreaterThan(5);
    const g = placeGlade(PORTALS);
    for (const s of [...g.bushes, ...g.rocks, ...g.colliders]) expect(away(s)).toBeGreaterThan(2);
    expect(away(RESERVE_WAY_ARRIVAL)).toBeCloseTo(1.6, 6);
    expect(Math.hypot(RESERVE_WAY_ARRIVAL.x, RESERVE_WAY_ARRIVAL.z)).toBeLessThan(Math.hypot(RESERVE_WAY.x, RESERVE_WAY.z));
    // facing the Tree: her facing (sin, cos) points to the middle
    const f = RESERVE_WAY_ARRIVAL.facing;
    expect(Math.sin(f) * -RESERVE_WAY_ARRIVAL.x + Math.cos(f) * -RESERVE_WAY_ARRIVAL.z).toBeGreaterThan(0);
  });

  it('stands only with the reserve in the registry and the Sky Islands done', () => {
    expect(reserveWayStands(true, true)).toBe(true);
    expect(reserveWayStands(true, false)).toBe(false);
    expect(reserveWayStands(false, true)).toBe(false);
  });
});
