/**
 * The corner of the summer of «Моя галявина» (./summer-look.ts): off what is kept, the guests' and the pets' places,
 * the trees, and inside the ring where no bush, stone or stump of the meadow is scattered (./look.ts buildLook); one
 * pack of no shadow, its collider; laid only in the summer indeed.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GLADE_SUMMER, GLADE_SUMMER_BLOCK, buildGladeSummer } from './summer-look';
import { kept } from './layout';
import { placeTrees } from './look';
import { HOMES } from './visitor-rules';
import { PET_CLEAR, PET_HOMES, PET_ROAM } from './pet-homes';
import { enterSeason, summerThings } from '../../game/season';

const { x, z, r } = GLADE_SUMMER;

describe('the corner of the summer on «Моя галявина»', () => {
  it('stands off the plots, the wicket and the way, the guests\' and the pets\' places and the trees', () => {
    expect(kept(x, z, r)).toBe(false);
    for (const [g, at] of Object.entries(HOMES)) expect(Math.hypot(at.x - x, at.z - z), g).toBeGreaterThan(r + 2);
    for (const [p, at] of Object.entries(PET_HOMES)) expect(Math.hypot(at.x - x, at.z - z), p).toBeGreaterThan(r + PET_CLEAR - PET_ROAM);
    for (const t of placeTrees(kept).trees) expect(Math.hypot(t.x - x, t.z - z)).toBeGreaterThan(r + 1.5);
    // the bushes are scattered from 10 m, the stones from 12, the stumps from 14 (./look.ts)
    expect(Math.hypot(x, z) + r).toBeLessThan(10);
  });

  it('is one pack of no shadow and its own colours, every part within its room, its collider given', () => {
    const scene = new THREE.Scene(), blocks: [number, number, number][] = [];
    const pack = buildGladeSummer(scene, () => 0, (bx, bz, br) => blocks.push([bx, bz, br]));
    expect(scene.children).toEqual([pack]);
    expect(pack.name).toBe('glade-summer-pack');
    expect(pack.castShadow).toBe(false);
    expect(pack.userData.noSnow).toBe(true);
    expect(pack.geometry.getAttribute('position').count / 3).toBeLessThan(5000);
    expect(blocks).toEqual([[x, z, GLADE_SUMMER_BLOCK]]);
    const pos = pack.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) expect(Math.hypot(pos.getX(i) - x, pos.getZ(i) - z)).toBeLessThan(r);
  });

  it('only in the summer of the calendar (the place shows its summer always)', () => {
    const at = (month: number) => { enterSeason('glade', {} as never, new Date(2026, month, 10)); return summerThings(); };
    expect([at(0), at(3), at(6), at(9)]).toEqual([false, false, true, false]);
    enterSeason('', {} as never, new Date(2026, 6, 10));
  });
});
