/**
 * Pip in the sea and the places of his command (./en-places.ts, WORLD-27, LEARN-23): by the rule of the task, each big
 * shell 15-25 m from his stone, clear of the residents and the things of the sea; on the sea floor she can swim to, off
 * the ways, the stars and the finds; none toward the ship; he himself by the way in, out of the ways to the residents.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { EN_GO_FAR, EN_GO_NEAR, enPlacesProblems, inRing, kindsAt } from '../../game/worldtasks/en-go';
import { COLLECT, DAILY_PLACES } from './collect';
import { BIG_SHELLS, EN_GIVEN, EN_PLACES, PIP_PLACE, READ_PLACES, buildBigShells } from './en-places';
import { readPlacesProblems } from '../../game/worldtasks/signpost';
import { CORAL_NEST, EASEL, GROTTO, HALF, LANDMARKS, LIFT_ROCK, LOOKOUT, MYSTERY_SPOTS, SPAWN, SQUARE_ARCH, TREE_ARCH, ZONES } from './layout';
import { pathDist } from './terrain';

const d = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** The residents in their zones and the things of the sea with a place of their own (the square is the way in). */
const BUSY = [...Object.values(ZONES).filter((z) => z !== ZONES.square), ...Object.values(LANDMARKS), CORAL_NEST, LIFT_ROCK, LOOKOUT, GROTTO, SQUARE_ARCH, TREE_ARCH, EASEL, SPAWN];

describe('Pip in the sea and the big shells of his command', () => {
  it('are in order by the rule of the task: each 15-25 m from his stone, clear of the residents; three, in three directions', () => {
    expect(enPlacesProblems(EN_PLACES, EN_GIVEN, BUSY)).toEqual([]);
    expect(kindsAt(EN_PLACES, EN_GIVEN)).toEqual(['shell']);
    expect(inRing(EN_PLACES, 'shell', EN_GIVEN)).toHaveLength(3);
    expect(EN_PLACES.every((p) => d(p, EN_GIVEN) >= EN_GO_NEAR && d(p, EN_GIVEN) <= EN_GO_FAR)).toBe(true);
    const apart = BIG_SHELLS.flatMap((a, i) => BIG_SHELLS.slice(i + 1).map((b) => d(a, b)));
    expect(Math.min(...apart)).toBeGreaterThan(15);
  });

  it('each lies where she can swim to it: in the sea, a few steps off a way, clear of the zones, the stars and the finds', () => {
    const bad = BIG_SHELLS.flatMap((p, i) => [
      Math.max(Math.abs(p.x), Math.abs(p.z)) > HALF - 6 && 'beyond the sea',
      pathDist(p.x, p.z) < 3 && 'on a way',
      pathDist(p.x, p.z) > 10 && 'far from any way',
      BUSY.some((b) => d(b, p) < 8) && 'at a resident or a thing of the sea',
      [...MYSTERY_SPOTS, ...COLLECT.items, ...DAILY_PLACES].some((f) => d(f, p) < 5) && 'at a star or a find',
    ].filter(Boolean).map((w) => `shell ${i} (${p.x}, ${p.z}): ${w}`));
    expect(bad).toEqual([]);
  });

  it('none lies toward the ship of Pantsyr from his stone (the way there is the turtle\'s)', () => {
    const to = Math.atan2(ZONES.ship.x - EN_GIVEN.x, ZONES.ship.z - EN_GIVEN.z);
    for (const p of BIG_SHELLS) {
      const a = Math.atan2(p.x - EN_GIVEN.x, p.z - EN_GIVEN.z) - to;
      expect(Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 180 / Math.PI, `${p.x}, ${p.z}`).toBeGreaterThan(25);
    }
  });

  it('he stands by the way in, facing it, out of the ways and of the residents', () => {
    expect(d(PIP_PLACE, SPAWN)).toBeLessThan(10);
    expect(pathDist(PIP_PLACE.x, PIP_PLACE.z)).toBeGreaterThan(1.5);
    expect(BUSY.filter((b) => b !== SPAWN).every((b) => d(b, PIP_PLACE) > 5)).toBe(true);
    const back = Math.atan2(SPAWN.x - PIP_PLACE.x, SPAWN.z - PIP_PLACE.z);
    expect(PIP_PLACE.heading).toBeCloseTo(back, 6);
  });

  it('the big shells: a mesh each of one geometry, each of its colour, on the ground, as wide as the scale says', () => {
    const meshes = buildBigShells(() => 1.5);
    expect(meshes.map((m) => m.name)).toEqual(['big-shell-0', 'big-shell-1', 'big-shell-2']);
    expect(new Set(meshes.map((m) => m.geometry)).size).toBe(1);
    expect(new Set(meshes.map((m) => m.material)).size).toBe(3);   // pink, white, gold: the places of reading by their colours
    expect(meshes.every((m) => m.position.y === 1.5)).toBe(true);
    const box = new THREE.Box3().setFromBufferAttribute(meshes[0].geometry.getAttribute('position') as THREE.BufferAttribute);
    expect(Math.max(box.max.x - box.min.x, box.max.z - box.min.z)).toBeGreaterThan(2);
    expect(box.max.y - box.min.y).toBeLessThan(2);   // low: she sees over it to Pip
  });

  it('the places of reading are the big shells by their colours: right by the rule, alike in name, each a shell of the command', () => {
    expect(readPlacesProblems(READ_PLACES, BUSY)).toEqual([]);
    expect(READ_PLACES.map((p) => [p.x, p.z])).toEqual(BIG_SHELLS.map((p) => [p.x, p.z]));
    expect(READ_PLACES.every((p) => p.kind === 'shell' && p.to.uk.endsWith(' мушлі'))).toBe(true);
  });
});
