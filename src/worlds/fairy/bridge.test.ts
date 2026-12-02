// The crossing that stays after the mushroom king's stones (./bridge.ts, PLAY-45): where its trail leads, and when it goes.
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createWorldScope } from '../../game/scope';
import type { KeptCrossing } from '../../game/worldtasks/stones';
import { BRIDGE_S, TRAIL_MAX, createBridge, trailTarget } from './bridge';
import { COLLECT } from './collect';
import { QUESTS } from './quests';

const v = (x: number, z: number) => new THREE.Vector3(x, 0, z);

describe('where the trail of the crossing leads', () => {
  // looking north (-z) across a stream from (0, 0), the far bank at (0, -4)
  const eye = { x: 0, z: 0 }, bank = { x: 0, z: -4 }, north = Math.PI;

  it('to the nearest point in sight across the stream, within reach of the far bank', () => {
    const near = v(1, -9), far = v(0, -15), aside = v(8, -5), behind = v(0, 3), beyond = v(0, -4 - TRAIL_MAX - 1);
    expect(trailTarget(eye, bank, north, [[far, aside, behind, beyond, near]])).toBe(near);
    expect(trailTarget(eye, bank, north, [[aside, behind, beyond]])).toBeNull();
  });

  it('to a find first; a secret or a star only when no find is in sight', () => {
    const find = v(0, -16), secret = v(0, -8);
    expect(trailTarget(eye, bank, north, [[find], [secret]])).toBe(find);
    expect(trailTarget(eye, bank, north, [[v(9, -4)], [secret]])).toBe(secret);
    expect(trailTarget(eye, bank, north, [[], []])).toBeNull();
  });

  it('in the Fairy Kingdom, from the king\'s stones, to a find of the collections he stands before', () => {
    const king = QUESTS.find((q) => q.id === 'mushking')!, h = king.heading, facing = h + Math.PI;
    const at = { x: king.x + Math.sin(h) * 4.5, z: king.z + Math.cos(h) * 4.5 };
    const fx = Math.sin(facing), fz = Math.cos(facing);
    // five places across (the most "order" lays in the world), the far bank 0.9 m past the last
    const far = { x: at.x + fx * (0.9 + 4 * 0.8 + 0.9), z: at.z + fz * (0.9 + 4 * 0.8 + 0.9) };
    const near = { x: at.x + fx * (0.9 - 1.7), z: at.z + fz * (0.9 - 1.7) };
    const finds = COLLECT.items.map((i) => v(i.x, i.z));
    const to = trailTarget(near, far, facing, [finds]);
    expect(to).not.toBeNull();
    expect(Math.hypot(to!.x - far.x, to!.z - far.z)).toBeLessThan(TRAIL_MAX);
  });
});

describe('the crossing', () => {
  /** A crossing of three stones, all on their places, across to the north; `disposed` counts its freeing. */
  function crossing() {
    const freed = { n: 0 };
    const stones = [0, 1, 2].map((i) => Object.assign(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()), { userData: { at: i } }));
    const c: KeptCrossing = { group: new THREE.Group(), stones, places: [v(0, -0.9), v(0, -1.7), v(0, -2.5)], facing: Math.PI, dispose: () => { freed.n++; } };
    return { c, freed };
  }
  function host(lists: THREE.Vector3[][]) {
    const burst = vi.fn(), hero = { root: new THREE.Object3D() };
    return { h: { sparks: { burst } as never, hero, groundY: () => 0, targets: () => lists }, burst, hero };
  }

  it('lights its stones, runs a trail to the find and goes once she is there', () => {
    const find = v(0, -10), { h, burst, hero } = host([[find]]);
    const b = createBridge(h, createWorldScope(new THREE.Scene()));
    const { c, freed } = crossing();
    b.keep(c);
    expect(b.state).toMatchObject({ up: true, kept: 1, lit: 3, of: 3, target: { x: 0, z: -10 } });
    for (let t = 0; t < 3; t += 0.05) b.update(0.05, t);
    expect(burst.mock.calls.length).toBeGreaterThan(10);
    // every burst on the way from the far bank to the find
    expect(burst.mock.calls.every(([p]) => p.z <= -3.3 + 1e-6 && p.z >= -10 - 1e-6)).toBe(true);
    hero.root.position.set(0.5, 0, -9);
    b.update(0.05, 3.1);
    expect(b.state).toMatchObject({ up: false, gone: 'reached' });
    expect(freed.n).toBe(1);
  });

  it('goes when the find is taken, after its time, or with the world; with no find in sight it is the lit crossing only', () => {
    const list = [v(0, -10)], one = host([list]);
    let b = createBridge(one.h, createWorldScope(new THREE.Scene()));
    let k = crossing(); b.keep(k.c);
    list.length = 0;
    b.update(0.05, 1);
    expect(b.state.gone).toBe('taken');

    const none = host([[v(30, 0)]]);
    b = createBridge(none.h, createWorldScope(new THREE.Scene()));
    k = crossing(); b.keep(k.c);
    expect(b.state.target).toBeNull();
    for (let t = 0; t < BRIDGE_S - 1; t += 1) b.update(1, t);
    expect(b.state.up).toBe(true);
    expect(none.burst).not.toHaveBeenCalled();
    b.update(1, BRIDGE_S);
    expect(b.state).toMatchObject({ up: false, gone: 'time' });
    expect(k.freed.n).toBe(1);

    const scope = createWorldScope(new THREE.Scene());
    b = createBridge(host([[v(0, -10)]]).h, scope);
    k = crossing(); b.keep(k.c);
    scope.dispose();
    expect(b.state.gone).toBe('world');
    expect(k.freed.n).toBe(1);
  });
});
