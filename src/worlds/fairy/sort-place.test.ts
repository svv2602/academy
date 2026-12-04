/**
 * The deer's "sort" stands before her, not on her (src/worlds/fairy/index.ts SORT_ARC): the task's own place
 * (src/game/worldtasks/blockers.ts inTask) holds no part of the deer, the asker. At SORT_ARC 2.5 the middle of her body
 * lay on its edge, and the walkthrough's check of things on the place stopped the piece "finale" in all four sizes
 * (CI 2026-12-04); at 3.2 her head did, 0.68 m ahead of her place and 1.63 m up (a walkthrough's probe, 2026-12-04).
 * Her body is taken as its middle, and her head as reaching HEAD_AHEAD toward the pedestals.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createRng } from '../../core/rng';
import { createWorldScope } from '../../game/scope';
import { generate as sortTask } from '../../game/tasks/sort';
import { inTask } from '../../game/worldtasks/blockers';
import { showSortInWorld } from '../../game/worldtasks/sort';
import { QUESTS } from './quests';

/** m: read from the world's source, which needs a page to load (./index.ts). */
const SORT_ARC = Number(/^const SORT_ARC = ([\d.]+);/m.exec(readFileSync(join(__dirname, 'index.ts'), 'utf8'))?.[1]);
/** m: how high the middle of the deer's body is; how far ahead of her place her head reaches (0.68 measured, and a
 *  margin for her idle), and how high. */
const MIDDLE_UP = 0.8, HEAD_AHEAD = 0.9, HEAD_UP = 1.6;

describe("the deer's sort before her", () => {
  it('reads the arc from the world', () => expect(SORT_ARC).toBeGreaterThan(1));

  it('neither her body nor her head on the place of her task, at every level', () => {
    const deer = QUESTS.find((q) => q.id === 'deer')!, h = deer.heading;
    const hooks = { prompt() {}, number() {}, good() {}, wrong: () => Promise.resolve(), hint: () => Promise.resolve() } as never;
    for (const level of [1, 2, 3, 4, 5]) {
      const show = showSortInWorld(new THREE.Scene(), sortTask(level, createRng(`deer-${level}`)), { x: deer.x + Math.sin(h) * SORT_ARC, z: deer.z + Math.cos(h) * SORT_ARC, facing: h },
        hooks, { groundY: () => 0, reach: 60, scope: createWorldScope(new THREE.Scene()) });
      for (const [ahead, up, what] of [[0, MIDDLE_UP, 'body'], [HEAD_AHEAD, HEAD_UP, 'head']] as const) {
        const p = new THREE.Vector3(deer.x + Math.sin(h) * ahead, up, deer.z + Math.cos(h) * ahead);
        expect(inTask(show, p), `level ${level}: her ${what}`).toBe(false);
      }
    }
  });
});
