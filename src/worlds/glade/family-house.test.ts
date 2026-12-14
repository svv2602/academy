/** The house of her family (./family-house.ts): its place keeps off everything that already stands or walks on the meadow. */
import { describe, expect, it } from 'vitest';
import { FAMILY_HOUSE, PLOTS, RADIUS, SPAWN, WICKET } from './layout';
import { HOUSE, HOUSE_SPOTS, houseAt, houseParts } from './family-house';
import { placeTrees } from './look';
import { kept } from './layout';
import { PET_HOMES, PET_ROAM } from './pet-homes';
import { HOMES } from './visitor-rules';
import { GLADE_SUMMER } from './summer-look';

const { x, z, r } = FAMILY_HOUSE;
const far = (p: { x: number; z: number }) => Math.hypot(p.x - x, p.z - z);
/** m from the house's middle to the walls' corner. */
const CORNER = Math.hypot(HOUSE.w, HOUSE.d) / 2;

describe('the family house', () => {
  it('stands beside the plots, inside the meadow, off the wicket and where she arrives', () => {
    expect(Math.hypot(x, z) + r).toBeLessThan(RADIUS);
    for (const p of PLOTS) expect(Math.abs(x - p.x) - p.w / 2 > r || Math.abs(z - p.z) - p.d / 2 > r).toBe(true);
    for (const p of [WICKET, SPAWN]) expect(far(p)).toBeGreaterThan(8);
  });
  it('clear of the guests, the way each comes from the edge, the pets, the summer corner and the trees', () => {
    for (const [id, h] of Object.entries(HOMES)) {
      expect(far(h), id).toBeGreaterThan(CORNER + 1);
      // ./visitors.ts `arrive`: straight from the edge (19 m) along the ray through its place
      for (let d = Math.hypot(h.x, h.z); d <= 19; d += 0.25) expect(far({ x: h.x / Math.hypot(h.x, h.z) * d, z: h.z / Math.hypot(h.x, h.z) * d }), `${id} on its way`).toBeGreaterThan(CORNER + 0.4);
    }
    for (const [id, h] of Object.entries(PET_HOMES)) expect(far(h), id).toBeGreaterThan(r + PET_ROAM);
    expect(far(GLADE_SUMMER)).toBeGreaterThan(r + GLADE_SUMMER.r);
    for (const t of placeTrees(kept).trees) expect(far(t), 'a tree').toBeGreaterThan(r + 0.8);
  });
  it('its door looks towards her: the places before it are nearer to where she arrives than the house', () => {
    const door = houseAt(HOUSE_SPOTS.door.x, HOUSE_SPOTS.door.z);
    expect(Math.hypot(door.x - SPAWN.x, door.z - SPAWN.z)).toBeLessThan(Math.hypot(x - SPAWN.x, z - SPAWN.z));
  });
  it('a small thing to draw: under 4000 triangles', () => {
    const tris = houseParts().reduce((n, g) => n + g.getAttribute('position').count / 3, 0);
    expect(tris).toBeLessThan(4000);
  });
});
