/**
 * The hub's winter (./winter-look.ts, WORLD-31 step 2): the fir stands where nothing else is and nobody walks, its
 * garland and the Tree's strings of lights are where they should be, the two meshes cost two draw calls and take no
 * snow of the shader, and the star of the fir is five rays.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BOARD } from './board-look';
import { CAULDRON } from './cauldron-look';
import { HUB_FLYOVER } from './flyover-path';
import { GARDEN_BEDS } from '../../game/garden';
import { bedAt } from './garden-look';
import { TOUR_CLEAR, placeGlade } from './glade-look';
import { PORTALS, PORTAL_R, TREE, WICKET, WICKET_ARRIVAL, arrivalAt } from './layout';
import { STUMP, stumpAt, treeShape } from './tree-look';
import { FIR, FIR_BLOCK, GARLAND, buildHubWinter, firAt, firTiers, starGeometry, winterLights } from './winter-look';

const fir = firAt();
const away = (p: { x: number; z: number }) => Math.hypot(p.x - fir.x, p.z - fir.z);
const curves = () => treeShape().branches.map((b) => b.curve);

describe('the fir', () => {
  it('stands between two arches, off their paths, the wicket and where she arrives', () => {
    for (const p of PORTALS) expect(away(p)).toBeGreaterThan(5);
    for (let i = 0; i < PORTALS.length; i++) expect(away(arrivalAt(i))).toBeGreaterThan(4);
    expect(away(WICKET)).toBeGreaterThan(3.5);
    expect(away(WICKET_ARRIVAL)).toBeGreaterThan(4.5);
    // the path of every arch runs from it to the roots: the fir is off each by more than its collider and a step
    for (const path of placeGlade(PORTALS).paths) for (const s of path) expect(away(s)).toBeGreaterThan(FIR_BLOCK + 1);
    expect(FIR.d).toBeLessThan(PORTAL_R);
  });

  it('is off the bushes and rocks, the cauldron, the board, the stump, the beds, the trunk and the tour', () => {
    const g = placeGlade(PORTALS);
    for (const s of [...g.bushes, ...g.rocks]) expect(away(s)).toBeGreaterThan(FIR.r + 0.6 * s.s);
    for (const c of g.colliders) expect(away(c)).toBeGreaterThan(c.r + FIR_BLOCK);
    expect(away(CAULDRON)).toBeGreaterThan(4);
    expect(away(BOARD)).toBeGreaterThan(4);
    expect(away(stumpAt())).toBeGreaterThan(STUMP.ring + FIR.r + 1);
    GARDEN_BEDS.forEach((_, i) => expect(away(bedAt(i))).toBeGreaterThan(3));
    expect(away(TREE)).toBeGreaterThan(TREE.r + 5);
    for (const t of HUB_FLYOVER.points) expect(Math.hypot(t.pos[0] - fir.x, t.pos[2] - fir.z)).toBeGreaterThanOrEqual(TOUR_CLEAR);
  });

  it('narrows tier by tier and its top is under 4 m', () => {
    const t = firTiers();
    expect(t).toHaveLength(FIR.tiers);
    for (let i = 1; i < t.length; i++) { expect(t[i].r).toBeLessThan(t[i - 1].r); expect(t[i].y).toBeGreaterThan(t[i - 1].y); }
    const top = t.at(-1)!;
    expect(top.y + top.h).toBeLessThan(4);
  });
});

describe('the lights', () => {
  it('a ring of the garland on every tier, its colours in turn; the Tree\'s strings over her head', () => {
    const all = winterLights(curves());
    const garland = all.filter((l) => Math.hypot(l.at.x - fir.x, l.at.z - fir.z) < FIR.r + 0.1);
    expect(garland).toHaveLength(FIR.tiers * GARLAND.perRow);
    for (const l of garland) expect(GARLAND.colours).toContain(l.colour);
    const tree = all.filter((l) => !garland.includes(l));
    expect(tree.length).toBeGreaterThan(40);
    // no bulb of the Tree hangs where she walks: over 4.5 m, the lowest of the sagging strings too
    for (const l of tree) expect(l.at.y).toBeGreaterThan(4.5);
  });

  it('the star: five rays (ten corners), nothing else', () => {
    const g = starGeometry(0.3);
    const pos = g.getAttribute('position');
    const far = new Set<string>();
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i); if (Math.hypot(x, y) > 0.29) far.add(`${Math.round(Math.atan2(x, y) * 100)}`); }
    expect(far.size).toBe(5);
  });

  it('the winter\'s things are two meshes, no snow of the shader on them, the fir blocks her way', () => {
    const scene = new THREE.Scene(), blocks: [number, number, number][] = [];
    const t = buildHubWinter(scene, curves(), (x, z, r) => blocks.push([x, z, r]));
    expect(scene.children).toHaveLength(2);
    for (const m of [t.pack, t.lights]) { expect(m.userData.noSnow).toBe(true); expect((m.material as THREE.Material).userData.noSnow).toBe(true); }
    expect(blocks).toEqual([[fir.x, fir.z, FIR_BLOCK]]);
    expect(t.pack.geometry.getAttribute('position').count / 3).toBeLessThan(4000);
    expect(t.lights.geometry.getAttribute('position').count / 3).toBeLessThan(2500);
  });
});
