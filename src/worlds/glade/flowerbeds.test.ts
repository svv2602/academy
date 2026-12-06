/**
 * The flowerbeds drawn (PLAY-66, ./flowerbeds.ts): a bed put shows only the building's own five flowers, each step adds
 * its flowers over the bed's earth (on a floor too), two draw calls with no shadow for the whole plot; the place's visit
 * of a new day grows them, the walkthrough's next day too; a bed taken away takes its flowers and its record with it.
 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { emptyGrid, erase, put } from '../../game/build/grid';
import { FLOWER_STEPS, STEP_FLOWERS, createFlowerbeds } from './flowerbeds';

const size = { w: 8, d: 8, h: 3 };
const per = (steps: number) => STEP_FLOWERS.slice(1, steps + 1).flat().length;

describe('the flowerbeds of the glade drawn (PLAY-66)', () => {
  it('grow by steps, on the ground and on a floor; two meshes, no shadow; a bed taken away takes its record', () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 6, 10));
    const scene = new THREE.Scene(), ws: Record<string, unknown> = {}, saved = vi.fn(), ends: (() => void)[] = [];
    const beds = createFlowerbeds(scene, { own: (f: () => void) => { ends.push(f); } } as never, ws, { x: 0, y: 0, z: -5 }, size, saved);
    expect(scene.children.map((o) => o.name)).toEqual(['glade-flowerbeds-stems', 'glade-flowerbeds-heads']);
    for (const m of scene.children as THREE.InstancedMesh[]) expect(m.castShadow).toBe(false);
    const grid = emptyGrid(size.w, size.d, size.h);
    put(grid, 1, 1, 'flowerbed'); put(grid, 4, 4, 'floor'); put(grid, 4, 4, 'flowerbed', 1);
    beds.sync(grid);
    expect(Object.keys(beds.levers.state()).sort()).toEqual(['1,1,0', '4,4,1']);
    expect(beds.levers.drawn()).toBe(0);
    // the same day again: nothing
    expect(beds.visit()).toBe(false);
    // the next day she comes: a step
    vi.setSystemTime(new Date(2026, 11, 7, 9));
    expect(beds.visit()).toBe(true);
    expect(beds.levers.drawn()).toBe(2 * per(1));
    // the flowers of the bed on a floor stand over the floor (0.15) and its earth (0.22)
    const heads = scene.getObjectByName('glade-flowerbeds-heads') as THREE.InstancedMesh, m = new THREE.Matrix4(), p = new THREE.Vector3();
    const ys: number[] = [];
    for (let i = 0; i < heads.count; i++) { heads.getMatrixAt(i, m); ys.push(p.setFromMatrixPosition(m).y); }
    expect(Math.max(...ys)).toBeGreaterThan(0.15 + 0.22 + 0.2);
    beds.levers.nextDay();
    expect(beds.levers.drawn()).toBe(2 * per(FLOWER_STEPS));
    beds.levers.nextDay();
    expect(beds.levers.drawn()).toBe(2 * per(FLOWER_STEPS));
    expect(saved).toHaveBeenCalled();
    erase(grid, 1, 1);
    beds.sync(grid);
    expect(Object.keys(beds.levers.state())).toEqual(['4,4,1']);
    expect(beds.levers.drawn()).toBe(per(FLOWER_STEPS));
    for (const e of ends) e();
    expect(scene.children).toEqual([]);
    vi.useRealTimers();
  });
});
