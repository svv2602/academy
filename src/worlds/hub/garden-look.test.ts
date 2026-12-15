// @vitest-environment happy-dom
/**
 * The garden by the Tree in the hub (./garden-look.ts, part C3 of the cauldron): its beds clear of everything (as the
 * cauldron, ./cauldron-look.test.ts), a fixed number of vertices whatever they show, drawn in the nests' call; the
 * cat's word of the garden after a dozing arch and before the cauldron (./index.ts hubLeft).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { afterEach, describe, expect, it } from 'vitest';
import { GARDEN, bedAt, bedGeometry, paintBed } from './garden-look';
import { PORTALS, arrivalAt, trunkR } from './layout';
import { inPassage, placeGlade } from './glade-look';
import { STUMP, stumpAt, treeShape } from './tree-look';
import { HUB_FLYOVER } from './flyover-path';
import { CAULDRON } from './cauldron-look';
import { BOARD } from './board-look';
import { buildNestLook } from './arch-look';
import { GARDEN_BEDS } from '../../game/garden';
import { defaultSave, type Save } from '../../core/save';
import { knowWorlds, knownWorlds, type ArtifactWorld } from '../../game/artifacts';
import { dailyState } from '../../game/daily-find';
import { addToStash } from '../../game/stash';
import { hubLeft } from './index';

describe('the beds behind the Tree', () => {
  it('each off the passages, the arrivals, the roots, the stump, the bushes and rocks, the tour, the cauldron and the board', () => {
    const r = Math.hypot(GARDEN.w, GARDEN.d) / 2, st = stumpAt();
    GARDEN_BEDS.forEach((_, i) => {
      const { x, z } = bedAt(i);
      expect(Math.hypot(x, z)).toBeGreaterThan(trunkR(0) + 2);
      for (const a of PORTALS) expect(inPassage(a, x, z, r + 0.3)).toBe(false);
      for (const p of PORTALS) { const s = arrivalAt(p.shelf); expect(Math.hypot(x - s.x, z - s.z)).toBeGreaterThan(2.3); }
      for (const root of treeShape().roots) { const t = root[root.length - 1]; expect(Math.hypot(x - t.x, z - t.z)).toBeGreaterThan(1.1); }
      expect(Math.hypot(x - st.x, z - st.z)).toBeGreaterThan(STUMP.ring + 1.4);
      for (const c of placeGlade(PORTALS).colliders) expect(Math.hypot(x - c.x, z - c.z)).toBeGreaterThan(c.r + r);
      for (const p of HUB_FLYOVER.points) if (p.pos[1] < 2.5) expect(Math.hypot(x - p.pos[0], z - p.pos[2])).toBeGreaterThan(1.4);
      expect(Math.hypot(x - CAULDRON.x, z - CAULDRON.z)).toBeGreaterThan(3);
      expect(Math.hypot(x - BOARD.x, z - BOARD.z)).toBeGreaterThan(3);
    });
  });

  it('as many vertices hidden, seed, sprout, ripe with five or none; hidden - nothing above the ground', () => {
    const n = (g: THREE.BufferGeometry) => g.getAttribute('position').count;
    const hidden = bedGeometry(0, { shown: false, stage: 'none', fruits: 0 });
    for (const look of [{ stage: 'seed', fruits: 0 }, { stage: 'sprout', fruits: 0 }, { stage: 'ripe', fruits: 5 }, { stage: 'ripe', fruits: 0 }] as const) {
      expect(n(bedGeometry(0, { shown: true, ...look }))).toBe(n(hidden));
    }
    hidden.computeBoundingBox();
    expect(hidden.boundingBox!.max.y).toBeLessThan(0);
    const ripe = bedGeometry(2, { shown: true, stage: 'ripe', fruits: 3 }), glow = ripe.getAttribute('glow');
    let glowing = 0; for (let i = 0; i < glow.count; i++) if (glow.getX(i) > 0) glowing++;
    const two = bedGeometry(2, { shown: true, stage: 'ripe', fruits: 2 }), glow2 = two.getAttribute('glow');
    let glowing2 = 0; for (let i = 0; i < glow2.count; i++) if (glow2.getX(i) > 0 && two.getAttribute('position').getY(i) >= 0) glowing2++;
    expect(glowing).toBeGreaterThan(0);
    expect(glowing2).toBeLessThan(glowing);                 // a fruit picked: one fewer on the bush
  });

  it('written again in place; drawn in the nests\' mesh, no call of its own', () => {
    const other = bedGeometry(0, { shown: false, stage: 'none', fruits: 0 });
    const merged = mergeGeometries([other, bedGeometry(1, { shown: false, stage: 'none', fruits: 0 })], false)!, start = other.getAttribute('position').count;
    paintBed(merged, start, 1, { shown: true, stage: 'ripe', fruits: 5 });
    const want = bedGeometry(1, { shown: true, stage: 'ripe', fruits: 5 }).getAttribute('position');
    expect(merged.getAttribute('position').getY(start + want.count - 1)).toBeCloseTo(want.getY(want.count - 1));
    expect(merged.getAttribute('position').getY(0)).toBe(-1);   // the bed before it untouched
    const scene = new THREE.Scene();
    buildNestLook(scene, { crystal: new THREE.OctahedronGeometry(0.3, 0) }, GARDEN_BEDS.map((_, i) => bedGeometry(i, { shown: true, stage: 'ripe', fruits: 5 })));
    let meshes = 0; scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes++; });
    const bare = new THREE.Scene(); buildNestLook(bare, { crystal: new THREE.OctahedronGeometry(0.3, 0) }, []);
    let bareMeshes = 0; bare.traverse((o) => { if ((o as THREE.Mesh).isMesh) bareMeshes++; });
    expect(meshes).toBe(bareMeshes);
  });
});

describe('the cat\'s word of the garden (hubLeft): after a dozing arch, before the cauldron', () => {
  const before = knownWorlds();
  afterEach(() => { knowWorlds(before); dailyState.day = null; });
  const part = (final: boolean) => ({ quests: {}, final, starsTaken: [], flags: {}, pos: null });
  it('ripe - to pick; sown today - planted; neither - the cauldron', () => {
    const WORLDS: ArtifactWorld[] = [{ id: 'fairy', shelf: 0 }, { id: 'forest', shelf: 1 }, { id: 'hub' }];
    knowWorlds(WORLDS);
    const s: Save = defaultSave(); s.pip.met = true; s.freeArches = true;
    s.worlds.fairy = part(true) as never; s.worlds.forest = part(true) as never;
    addToStash(s, 'cone', 3); addToStash(s, 'butterfly', 1);
    dailyState.day = '2026-11-29';
    expect(hubLeft(s, 'entry')).toBe('hub_cauldron_call');
    s.garden = { fairy: { planted: '2026-11-29', picked: 0 } };
    expect(hubLeft(s, 'entry')).toBe('hub_garden_planted');
    dailyState.day = '2026-11-30';
    expect(hubLeft(s, 'entry')).toBe('hub_cauldron_call');          // a sprout: nothing to say of it
    dailyState.day = '2026-12-01';
    expect(hubLeft(s, 'entry')).toBe('hub_garden_ripe');
  });
});
