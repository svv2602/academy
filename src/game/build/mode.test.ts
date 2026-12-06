// @vitest-environment happy-dom
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { BUILD_VERSION } from './grid';
import { createBuildView } from './render';

// the game's elements the scene's stage reaches (src/ui/ui.ts reads them as it is imported)
document.body.innerHTML = '<canvas id="c"></canvas><button id="btnAct"></button>';
const { openBuild, building, FRAME } = await import('./mode');
const mode = await import('./mode');

function host() {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 500);
  camera.position.set(0, 8, -8); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  const g = {
    scene, camera, renderer: { domElement: document.getElementById('c')! },
    cat: { root: new THREE.Object3D() }, hero: { root: new THREE.Object3D(), heading: 0, play: () => {} },
    groundY: () => 0, persist: vi.fn(), camTask: null as unknown, busy: false, auto: null, visit: 1, cam: { focus: null, yaw: 0 }, finale: 0,
  };
  const stage = { busy: () => g.busy, take: () => { g.busy = true; }, release: () => { g.busy = false; } };
  return Object.assign(g, { stage });
}
const SIZE = { w: 6, d: 6, h: 3 };

describe('the building, a scene of the place', () => {
  it('opens as a scene (she held), stores every piece at once, ends by ✅ with what was placed; adds nothing to the scene', async () => {
    const g = host(), view = createBuildView(SIZE), ws: Record<string, unknown> = {};
    g.scene.add(view.group);
    const children = [...g.scene.children];
    const placed: [string, number][] = [], erased: [number, number, string][] = [];
    const end = openBuild(g as never, { ws, size: SIZE, view, stage: g.stage, origin: { x: 0, y: 0, z: 0 }, yaw: 0, kinds: () => ['wall', 'door'], onPlaced: (k, n) => placed.push([k, n]), onErased: (x, z, k) => erased.push([x, z, k]) });
    await vi.waitFor(() => expect(mode.building).not.toBeNull());
    expect(g.busy).toBe(true);
    expect(g.camTask).not.toBeNull();
    expect(view.group.getObjectByName('build-roof')!.visible).toBe(false);      // the roofs hidden while she builds
    expect(g.camera.fov).toBe(FRAME.lens);
    expect(document.querySelectorAll('#buildBar button')).toHaveLength(3);          // wall, door, the eraser
    const b = mode.building!;
    b.turn(2);
    b.put(0, 0, 'wall'); b.put(0, 0, 'wall'); b.put(1, 0, 'door');
    expect(placed).toEqual([['wall', 1], ['wall', 2], ['door', 1]]);
    expect(g.persist).toHaveBeenCalledTimes(3);
    expect((ws.build as { v: number }).v).toBe(BUILD_VERSION);
    b.erase(0, 0);
    expect(view.counts().wall).toBe(1);
    expect(erased).toEqual([[0, 0, 'wall']]);
    (document.querySelector('#buildSide .end') as HTMLElement).dispatchEvent(new Event('pointerdown'));
    expect(await end).toEqual({ placed: { wall: 1, door: 1 }, roof: true });
    expect(g.busy).toBe(false);
    expect(g.camTask).toBeNull();
    expect(g.camera.fov).toBe(55);
    expect(view.group.getObjectByName('build-roof')!.visible).toBe(true);
    // she stands before the plot facing it, the camera behind her (whatever turn the view was left at)
    expect(g.hero.root.position.z).toBeLessThan(-3);
    expect(Math.cos(g.cam.yaw)).toBeCloseTo(-1);
    expect(document.getElementById('buildBar')).toBeNull();
    expect(g.scene.children).toEqual(children);
    expect(building).toBeNull();
  });
  it('a tap on a cell puts the chosen piece on top of its column; the eraser takes the top one away', async () => {
    const g = host(), view = createBuildView(SIZE), ws: Record<string, unknown> = {};
    const end = openBuild(g as never, { ws, size: SIZE, view, stage: g.stage, origin: { x: 0, y: 0, z: 0 }, yaw: 0, kinds: () => ['wall'] });
    await vi.waitFor(() => expect(mode.building).not.toBeNull());
    const b = mode.building!;
    // the camera as the frame stands it (the test has no loop): where the scene's camera looks from
    const t = g.camTask as { target: THREE.Vector3; yaw: number; pitch: number; dist: number };
    g.camera.position.set(t.target.x + Math.sin(t.yaw) * Math.cos(t.pitch) * t.dist, t.target.y + Math.sin(t.pitch) * t.dist, t.target.z + Math.cos(t.yaw) * Math.cos(t.pitch) * t.dist);
    g.camera.lookAt(t.target); g.camera.updateMatrixWorld();
    const cell = b.cells().find((c) => c.x === 2 && c.z === 3)!;
    const tap = () => document.getElementById('c')!.dispatchEvent(Object.assign(new Event('pointerdown'), { clientX: cell.sx, clientY: cell.sy }));
    tap();
    expect(b.grid.cols[2 + 3 * 6]).toEqual([{ kind: 'wall', rot: 0 }]);
    (document.querySelector('#buildBar [data-kind="erase"]') as HTMLElement).dispatchEvent(new Event('pointerdown'));
    tap();
    expect(b.grid.cols[2 + 3 * 6]).toEqual([]);
    b.close();
    await end;
  });
  it('a field of a later version: the building does not open, nothing written over it', async () => {
    const g = host(), later = { v: BUILD_VERSION + 1, cells: 'x' }, ws: Record<string, unknown> = { build: later };
    expect(await openBuild(g as never, { ws, size: SIZE, view: createBuildView(SIZE), stage: g.stage, origin: { x: 0, y: 0, z: 0 }, yaw: 0, kinds: () => ['wall'] })).toBeNull();
    expect(ws.build).toBe(later);
    expect(g.busy).toBe(false);
  });
});
