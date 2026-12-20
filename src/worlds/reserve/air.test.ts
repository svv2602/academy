/**
 * The air of the lands (./look/more.ts createAir): no flake is drawn over the place of a task open in the world, at any
 * height - wherever the task stands (the CI of 2026-12-20: a leaf on the place of Burmylo's «whose», off every reserved
 * place). Tasks are put on the places of the residents and over a grid of every land the air drifts in.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { inTask } from '../../game/worldtasks/blockers';
import { HOMES, LANDS } from './layout';
import { createAir, overTask, type TaskPlace } from './look/more';

const places: TaskPlace[] = [];
for (const h of Object.values(HOMES)) places.push({ center: new THREE.Vector3(h.x, 0, h.z), facing: h.heading, extent: { side: 1.6, depth: 1.2 } });
for (const id of ['forest', 'steppe', 'desert', 'polar'] as const) {
  const l = LANDS[id];
  for (let dx = -10; dx <= 10; dx += 5) for (let dz = -10; dz <= 10; dz += 5)
    places.push({ center: new THREE.Vector3(l.x + dx, 0, l.z + dz), facing: (dx + dz) * 0.1, extent: { side: 1.8, depth: 1.4 } });
}

describe('the air of the lands and an open task', () => {
  it('draws no flake on the place of the open task, at any time', () => {
    let task: TaskPlace | null = null;
    const air = createAir(new THREE.Scene(), () => task);
    const m = new THREE.Matrix4(), p = new THREE.Vector3();
    let near = 0;
    const bad: string[] = [];   // one expect at the end: an expect per flake took over 5 s on the runner
    for (const t of places) {
      task = t;
      for (let time = 0; time < 40; time += 0.7) {
        air.update(time);
        for (let i = 0; i < air.mesh.count; i++) {
          air.mesh.getMatrixAt(i, m); p.setFromMatrixPosition(m);
          // as the gate looks (blockers.ts onPlace): the middle, or the middle at the task's height when it reaches it
          if (p.y < -10) continue;
          if (inTask(t, p.clone().setY(t.center.y))) bad.push(`a flake at (${p.x.toFixed(2)}, ${p.z.toFixed(2)}) on the task at (${t.center.x}, ${t.center.z})`);
          if (Math.hypot(p.x - t.center.x, p.z - t.center.z) < 6) near++;
        }
      }
    }
    expect(bad.slice(0, 3)).toEqual([]);
    expect(near).toBeGreaterThan(0);   // the flakes are there round the places, only off them
  }, 30_000);

  it('is free to drift with no task open', () => {
    expect(overTask(null, new THREE.Vector3())).toBe(false);
    const t: TaskPlace = { center: new THREE.Vector3(5, 0, 5), facing: 0, extent: { side: 1, depth: 1 } };
    expect(overTask(t, new THREE.Vector3(5, 4.5, 5))).toBe(true);
    expect(overTask(t, new THREE.Vector3(9, 1, 5))).toBe(false);
  });
});
