// @vitest-environment happy-dom
/**
 * The critters of the Sweet Land (./critters.ts, WORLD-30): three kinds, each does both of its actions, a tap starts its
 * own reaction and it goes back to what it did; they live where they belong - the bunnies on free ground by their home,
 * the fish in the river off the bridge and the tiles of Kakao before it, the snails on a way's edge -; with no magic the bunnies hop lower and the fish
 * never leap; a held one keeps still; three light instanced meshes casting no shadow.
 */
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  BUNNY_ROAM, CRITTER_ACTIONS, CRITTER_CALM, CRITTER_REACTION, CRITTER_REACTION_TIME, FISH, FISH_OFF_BRIDGE, FISH_SPAN, LEAP_LONG, SNAIL_EDGE, SNAIL_SPAN,
  alongCourse, bunnyGeometry, courseLength, createCritterHerd, createSweetCritters, critterHabitat, fishGeometry, snailGeometry,
  type CritterHabitat, type CritterKind,
} from './critters';
import { FRIENDS } from './index';
import { groundFree } from './life';
import { BRIDGE, RIVER_HALF } from './layout';
import { buildScenery } from './scenery';
import { colliders, pathDist, riverDist, type Collider } from './terrain';

vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));

const KINDS: CritterKind[] = ['bunny', 'fish', 'snail'];
const run = (herd: ReturnType<typeof createCritterHerd>, s: number, each?: () => void) => { for (let t = 0; t < s; t += 0.05) { herd.update(0.05); each?.(); } };

describe('the critters of the Sweet Land (WORLD-30)', () => {
  let hab: CritterHabitat, blocked: Collider[];
  beforeAll(() => {
    colliders.length = 0;
    buildScenery(new THREE.Scene());
    for (const f of FRIENDS) colliders.push({ x: f.x, z: f.z, r: 0.8 });
    blocked = [...colliders];
    hab = critterHabitat(blocked);
  });
  afterAll(() => { colliders.length = 0; });

  it('three kinds in their numbers: six bunnies, the fish, four snails', () => {
    const herd = createCritterHerd(hab);
    expect(herd.all.filter((c) => c.kind === 'bunny')).toHaveLength(6);
    expect(herd.all.filter((c) => c.kind === 'fish')).toHaveLength(FISH);
    expect(herd.all.filter((c) => c.kind === 'snail')).toHaveLength(4);
  });

  it('every kind does both its actions (the fish leap once the magic livens the river)', () => {
    const herd = createCritterHerd(hab), seen = new Map<CritterKind, Set<string>>(KINDS.map((k) => [k, new Set()]));
    herd.share(1);
    run(herd, 60, () => { for (const c of herd.all) seen.get(c.kind)!.add(c.state); });
    for (const k of KINDS) for (const a of CRITTER_ACTIONS[k]) expect(seen.get(k)!.has(a), `${k} ${a}`).toBe(true);
  });

  it('a tap starts the kind\'s own reaction, and it goes back to its life after it', () => {
    for (const k of KINDS) {
      const herd = createCritterHerd(hab), c = herd.all.find((x) => x.kind === k)!;
      const hit = herd.tap((x) => (x === c ? 1 : 999), 50);
      expect(hit).toBe(c);
      expect(c.state).toBe(CRITTER_REACTION[k]);
      expect(c.taps).toBe(1);
      run(herd, 0.4);
      expect(c.act).toBeGreaterThan(0.3);
      run(herd, CRITTER_REACTION_TIME[k] + 0.2);
      expect(c.state).not.toBe(CRITTER_REACTION[k]);
      expect(CRITTER_ACTIONS[k] as readonly string[]).toContain(c.state);
    }
  });

  it('a tap far from all of them hits none', () => {
    const herd = createCritterHerd(hab);
    expect(herd.tap(() => 500, 50)).toBeNull();
  });

  it('the bunnies stay on free ground within their roam, the fish in the river off the bridge and the tiles of Kakao before it, the snails on their way\'s edge', () => {
    const herd = createCritterHerd(hab);
    herd.share(1);
    const wrong: string[] = [];
    run(herd, 90, () => {
      for (const c of herd.all) {
        if (c.kind === 'bunny') {
          if (Math.hypot(c.pos.x - c.home.x, c.pos.z - c.home.z) > BUNNY_ROAM + 0.01) wrong.push(`a bunny ${Math.hypot(c.pos.x - c.home.x, c.pos.z - c.home.z).toFixed(2)} m from home`);
          if (c.state === 'nibble' && !groundFree(c.pos.x, c.pos.z, blocked)) wrong.push(`a bunny nibbles on ground not free at ${c.pos.x.toFixed(1)}, ${c.pos.z.toFixed(1)}`);
          if (c.pos.y < hab.ground(c.pos.x, c.pos.z) - 0.01) wrong.push('a bunny under the ground');
        } else if (c.kind === 'fish') {
          if (riverDist(c.pos.x, c.pos.z) > RIVER_HALF) wrong.push(`a fish out of the river at ${c.pos.x.toFixed(1)}, ${c.pos.z.toFixed(1)}`);
          if (Math.hypot(c.pos.x - BRIDGE.x, c.pos.z - BRIDGE.z) < FISH_OFF_BRIDGE) wrong.push('a fish by the bridge, on the place of Kakao\'s tiles');
        } else if (Math.abs(pathDist(c.pos.x, c.pos.z) - SNAIL_EDGE) > 0.5) wrong.push(`a snail ${pathDist(c.pos.x, c.pos.z).toFixed(2)} m from its way's middle`);
      }
    });
    expect([...new Set(wrong)]).toEqual([]);
  });

  it('the homes: the bunnies clear of each other and of the colliders, the fish apart along the river', () => {
    for (const b of hab.bunnies) {
      expect(groundFree(b.x, b.z, blocked)).toBe(true);
      for (const o of hab.bunnies) if (o !== b) expect(Math.hypot(o.x - b.x, o.z - b.z)).toBeGreaterThanOrEqual(6);
    }
    const length = courseLength(hab.course);
    for (const s of hab.fish) {
      expect(s - FISH_SPAN - LEAP_LONG).toBeGreaterThan(0);
      expect(s + FISH_SPAN + LEAP_LONG).toBeLessThan(length);
      for (const o of hab.fish) if (o !== s) expect(Math.abs(o - s)).toBeGreaterThan(2 * FISH_SPAN);
    }
    expect(hab.snails).toHaveLength(4);
    for (const e of hab.snails) {
      expect(Math.hypot(e.dx, e.dz)).toBeCloseTo(1, 5);
      for (const k of [-1, 1]) expect(groundFree(e.home.x + e.dx * SNAIL_SPAN * k, e.home.z + e.dz * SNAIL_SPAN * k, blocked)).toBe(true);
    }
    // a point along the course lies on the river's middle line
    const { at } = alongCourse(hab.course, length / 2);
    expect(riverDist(at.x, at.z)).toBeLessThan(0.5);
  });

  it('with no magic the land is quiet: the bunnies hop lower, the fish never leap by themselves', () => {
    const highest = (lively: number) => {
      const herd = createCritterHerd(hab);
      herd.share(lively);
      let top = 0, leaps = 0;
      run(herd, 60, () => {
        for (const c of herd.all) {
          if (c.kind === 'bunny' && c.state === 'hop') top = Math.max(top, c.pos.y - hab.ground(c.pos.x, c.pos.z));
          if (c.kind === 'fish' && c.state === 'leap') leaps++;
        }
      });
      return { top, leaps };
    };
    const quiet = highest(0), lively = highest(1);
    expect(quiet.leaps).toBe(0);
    expect(lively.leaps).toBeGreaterThan(0);
    expect(quiet.top).toBeLessThan(lively.top * 0.6);
    expect(quiet.top).toBeGreaterThan(0.05);
  });

  it('a held critter keeps still in its calm action until a tap, then reacts', () => {
    for (const k of KINDS) {
      const herd = createCritterHerd(hab), c = herd.all.find((x) => x.kind === k)!;
      const at = c.pos.clone();
      herd.hold(c, at);
      run(herd, 5);
      expect(c.state).toBe(CRITTER_CALM[k]);
      expect(c.pos.distanceTo(at)).toBeLessThan(1e-6);
      herd.tap((x) => (x === c ? 1 : 999), 50);
      expect(c.state).toBe(CRITTER_REACTION[k]);
      expect(c.held).toBeNull();
    }
  });

  it('each shape is light and carries what its shader moves', () => {
    for (const g of [bunnyGeometry(), fishGeometry(), snailGeometry()]) {
      expect(g.getAttribute('position').count / 3).toBeLessThan(400);
      expect(g.getAttribute('part')).toBeDefined();
      expect(g.getAttribute('color')).toBeDefined();
    }
  });

  it('the world draws the three kinds as instanced meshes casting no shadow', () => {
    const scene = new THREE.Scene();
    const g = { scene, sparks: { burst: vi.fn() }, busy: false, started: () => true, touch: true } as unknown as Parameters<typeof createSweetCritters>[0];
    const critters = createSweetCritters(g, hab);
    const meshes = scene.children.filter((o): o is THREE.InstancedMesh => o instanceof THREE.InstancedMesh);
    expect(meshes.map((m) => m.name)).toEqual(['sweet-bunny', 'sweet-fish', 'sweet-snail']);
    for (const m of meshes) expect(m.castShadow).toBe(false);
    critters.update(0.05);
    expect(critters.tap(() => 9999)).toBe(false);
  });
});
