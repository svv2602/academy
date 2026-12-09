// @vitest-environment happy-dom
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { BUILD_VERSION } from './grid';
import { createBuildView } from './render';

// the game's elements the scene's stage reaches (src/ui/ui.ts reads them as it is imported)
document.body.innerHTML = '<canvas id="c"></canvas><button id="btnAct"></button><div id="bubble"><p id="bubbleText">З поверненням!</p></div>';
const { openBuild, building, FRAME, familyOf, groupOf, edgeOfTarget } = await import('./mode');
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
    // the soft grid of the cells while she builds (Б1): one set of lines, w + 1 and d + 1 of them
    const lines = g.scene.getObjectByName('build-grid') as THREE.LineSegments;
    expect(lines.geometry.getAttribute('position').count).toBe(2 * (SIZE.w + 1 + SIZE.d + 1));
    expect(document.querySelectorAll('#buildBar button')).toHaveLength(6);          // «Дім», wall, door, the eraser, 🔄, ↩️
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
    expect(await end).toEqual({ placed: { wall: 1, door: 1 }, roof: false });      // a wall and a door are no room yet (./roof.ts)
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
  it('the bubble is out of sight while she builds, but for a word of the building (a line begun just after a piece); ✅ - as before', async () => {
    const g = host(), view = createBuildView(SIZE), ws: Record<string, unknown> = {};
    const bubble = document.getElementById('bubble')!, text = document.getElementById('bubbleText')!;
    text.textContent = 'З поверненням!';
    const end = openBuild(g as never, { ws, size: SIZE, view, stage: g.stage, origin: { x: 0, y: 0, z: 0 }, yaw: 0, kinds: () => ['wall'] });
    await vi.waitFor(() => expect(mode.building).not.toBeNull());
    expect(bubble.style.display).toBe('none');
    // a line not of the building (the day's star, a word of another event): still out of sight
    text.textContent = 'А це тобі зірочка!';
    await new Promise((r) => setTimeout(r, 0));
    expect(bubble.style.display).toBe('none');
    // a piece put, then the cat's word of it: in the bubble
    mode.building!.put(0, 0, 'wall');
    text.textContent = 'Перша стіна!';
    await vi.waitFor(() => expect(bubble.style.display).toBe(''));
    expect(document.body.classList.contains('building')).toBe(true);
    mode.building!.close(); await end;
    expect(bubble.style.display).toBe('');
    expect(document.body.classList.contains('building')).toBe(false);
  });
  it('a kind past the 62 the field names is not put, and a note says why (no voice); erased one - room again; nothing lost', async () => {
    const g = host(), view = createBuildView({ w: 8, d: 8, h: 3 }), ws: Record<string, unknown> = {};
    const end = openBuild(g as never, { ws, size: { w: 8, d: 8, h: 3 }, view, stage: g.stage, origin: { x: 0, y: 0, z: 0 }, yaw: 0, kinds: () => ['wall'] });
    await vi.waitFor(() => expect(mode.building).not.toBeNull());
    const b = mode.building!;
    for (let i = 0; i < 62; i++) expect(b.put(i % 8, Math.floor(i / 8), `k${i}`)).toBe(true);
    expect(document.getElementById('buildNote')!.className).toBe('hidden');
    expect(b.put(6, 7, 'k62')).toBe(false);
    const note = document.getElementById('buildNote')!;
    expect(note.className).toBe('');
    expect(note.textContent).toContain('62');
    expect(b.put(6, 7, 'k3')).toBe(true);                          // a kind standing already goes on
    b.erase(0, 0);                                                  // k0 gone: room for one more
    expect(b.put(7, 7, 'k62')).toBe(true);
    expect((ws.build as { kinds: string[] }).kinds).toHaveLength(62);
    (document.querySelector('#buildSide .end') as HTMLElement).dispatchEvent(new Event('pointerdown'));
    await end;
    expect(document.getElementById('buildNote')).toBeNull();
  });
  it('a tap on a cell puts the chosen piece on top of its column; the eraser takes the top one away', async () => {
    const g = host(), view = createBuildView(SIZE), ws: Record<string, unknown> = {};
    // a path: a piece of a cell (a house's piece goes onto an edge - the next test)
    const end = openBuild(g as never, { ws, size: SIZE, view, stage: g.stage, origin: { x: 0, y: 0, z: 0 }, yaw: 0, kinds: () => ['path'] });
    await vi.waitFor(() => expect(mode.building).not.toBeNull());
    const b = mode.building!;
    // the camera as the frame stands it (the test has no loop): where the scene's camera looks from
    const t = g.camTask as { target: THREE.Vector3; yaw: number; pitch: number; dist: number };
    g.camera.position.set(t.target.x + Math.sin(t.yaw) * Math.cos(t.pitch) * t.dist, t.target.y + Math.sin(t.pitch) * t.dist, t.target.z + Math.cos(t.yaw) * Math.cos(t.pitch) * t.dist);
    g.camera.lookAt(t.target); g.camera.updateMatrixWorld();
    const cell = b.cells().find((c) => c.x === 2 && c.z === 3)!;
    const c = document.getElementById('c')!;
    const ptr = (type: string, x: number, y: number) => c.dispatchEvent(Object.assign(new Event(type), { clientX: x, clientY: y, pointerId: 1 }));
    const ghost = () => view.group.getObjectByName('build-ghost');
    const tap = () => { ptr('pointerdown', cell.sx, cell.sy); ptr('pointerup', cell.sx, cell.sy); };
    // the finger down: the ghost of the path where it will stand, nothing put yet; up on the cell: put, the ghost gone
    ptr('pointerdown', cell.sx, cell.sy);
    expect(ghost()?.visible).toBe(true);
    expect(ghost()!.position.toArray()).toEqual([2 - 3 + 0.5, 0, 3 - 3 + 0.5]);
    expect(b.grid.cols[2 + 3 * 6]).toEqual([]);
    ptr('pointerup', cell.sx, cell.sy);
    expect(b.grid.cols[2 + 3 * 6]).toEqual([{ kind: 'path', rot: 0 }]);
    expect(ghost()?.visible).toBe(false);
    b.put(2, 3, 'wall');       // a wall in a cell, as an older plot keeps one
    // the cell behind that wall: where the lever says a finger finds it, the finger finds it (the wall's top reaches over its middle)
    const behind = b.cells().find((k) => k.x === 2 && k.z === 4)!;
    expect(b.hit(behind.sx, behind.sy)).toMatchObject({ x: 2, z: 4 });
    for (const k of b.cells()) expect(b.hit(k.sx, k.sy)).toMatchObject({ x: k.x, z: k.z });
    // down on the plot, moved off it and let go there: nothing put (Б1: let go past the edge - cancelled)
    ptr('pointerdown', cell.sx, cell.sy); ptr('pointermove', 2, 2);
    expect(ghost()?.visible).toBe(false);
    ptr('pointerup', 2, 2);
    expect(b.grid.cols.flat()).toHaveLength(2);
    // a tap on the grass past the plot's edge puts nothing (before: the nearest cell within 60 px took a wall)
    const edge = b.cells().filter((k) => k.x === 5).sort((p, q) => q.sx - p.sx)[0], beside = b.cells().find((k) => k.x === 4 && k.z === edge.z)!;
    const past = edge.sx + (edge.sx - beside.sx) * 0.9;
    ptr('pointerdown', past, edge.sy); ptr('pointerup', past, edge.sy);
    expect(b.grid.cols.flat()).toHaveLength(2);
    (document.querySelector('#buildBar [data-kind="erase"]') as HTMLElement).dispatchEvent(new Event('pointerdown'));
    // the eraser's ghost: the piece it would take, at its place
    ptr('pointerdown', cell.sx, cell.sy);
    expect(ghost()?.visible).toBe(true);
    ptr('pointerup', cell.sx, cell.sy);
    tap();
    expect(b.grid.cols[2 + 3 * 6]).toEqual([]);
    b.close();
    await end;
  });
  it('a wall, a window or a door goes onto the edge of the cell\'s nearest side (the customer\'s «по стенам - первый вариант»); the eraser takes the edge first; ↩️ too', async () => {
    const g = host(), view = createBuildView(SIZE), ws: Record<string, unknown> = {}, placed: [string, number][] = [];
    const end = openBuild(g as never, { ws, size: SIZE, view, stage: g.stage, origin: { x: 0, y: 0, z: 0 }, yaw: 0, kinds: () => ['wall', 'door'], onPlaced: (k, n) => placed.push([k, n]) });
    await vi.waitFor(() => expect(mode.building).not.toBeNull());
    const b = mode.building!;
    const t = g.camTask as { target: THREE.Vector3; yaw: number; pitch: number; dist: number };
    g.camera.position.set(t.target.x + Math.sin(t.yaw) * Math.cos(t.pitch) * t.dist, t.target.y + Math.sin(t.pitch) * t.dist, t.target.z + Math.cos(t.yaw) * Math.cos(t.pitch) * t.dist);
    g.camera.lookAt(t.target); g.camera.updateMatrixWorld();
    const c = document.getElementById('c')!, ghost = () => view.group.getObjectByName('build-ghost')!;
    const ptr = (type: string, x: number, y: number) => c.dispatchEvent(Object.assign(new Event(type), { clientX: x, clientY: y, pointerId: 3 }));
    // a point of the cell 2,2 near its right side (x + 1): projected from the plot's own space
    const at = (x: number, z: number) => { const v = new THREE.Vector3(x - 3, 0, z - 3).project(g.camera); return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight }; };
    const p = at(2.9, 2.5);
    expect(b.hit(p.x, p.y)).toEqual({ x: 2, z: 2, side: 1 });
    expect(edgeOfTarget({ x: 2, z: 2, side: 1 })).toEqual({ axis: 'x', i: 3, j: 2 });
    ptr('pointerdown', p.x, p.y);
    expect(ghost().visible).toBe(true);
    expect(ghost().matrixAutoUpdate).toBe(false);          // placed as the view draws an edge (edgeMatrix)
    ptr('pointerup', p.x, p.y);
    expect(b.grid.cols.flat()).toEqual([]);
    expect(b.edges.x[3 + 2 * 7]).toEqual([{ kind: 'wall', rot: 0 }]);
    expect(placed).toEqual([['wall', 1]]);
    expect((ws.edges as { v: number }).v).toBe(1);          // written at once, as the cells
    // the near side of the cell 4,1: the line z = 1 over the cell 4
    const q = at(4.5, 1.08);
    ptr('pointerdown', q.x, q.y); ptr('pointerup', q.x, q.y);
    expect(b.edges.z[4 + 1 * 6]).toEqual([{ kind: 'wall', rot: 0 }]);
    // the eraser at the right side of 2,2: the edge's wall goes, nothing of the cell
    b.put(2, 2, 'wall');
    (document.querySelector('#buildBar [data-kind="erase"]') as HTMLElement).dispatchEvent(new Event('pointerdown'));
    ptr('pointerdown', p.x, p.y); ptr('pointerup', p.x, p.y);
    expect(b.edges.x[3 + 2 * 7]).toEqual([]);
    expect(b.grid.cols[2 + 2 * 6]).toEqual([{ kind: 'wall', rot: 0 }]);
    // nothing left on that edge: the cell's own wall goes
    ptr('pointerdown', p.x, p.y); ptr('pointerup', p.x, p.y);
    expect(b.grid.cols[2 + 2 * 6]).toEqual([]);
    // ↩️ back, one by one: the cell's wall, the edge's wall
    expect(b.undo()).toBe(true); expect(b.grid.cols[2 + 2 * 6]).toEqual([{ kind: 'wall', rot: 0 }]);
    expect(b.undo()).toBe(true); expect(b.edges.x[3 + 2 * 7]).toEqual([{ kind: 'wall', rot: 0 }]);
    b.close();
    expect(await end).toMatchObject({ placed: { wall: 3 } });
  });
  it('the bar in groups «Дім / Город / Двір» (Б1): one button a family, its kinds - colours and the worlds\' forms - in a row over the bar; a gift\'s number, none left - dimmed and not put', async () => {
    const g = host(), view = createBuildView(SIZE), ws: Record<string, unknown> = {};
    const plain = ['floor', 'wall', 'wall_rose', 'wall_sky', 'wall_window', 'door', 'fence', 'path', 'flowerbed', 'lamp', 'bed', 'feeder', 'gate', 'cot', 'table'];
    const gifts = ['wall_lilac', 'wall_window_lilac', 'fence_rose', 'bench_lilac', 'logwall', 'stump', 'belllamp'];
    const left: Record<string, number> = Object.fromEntries(gifts.map((k) => [k, 1]));
    const end = openBuild(g as never, {
      ws, size: SIZE, view, stage: g.stage, origin: { x: 0, y: 0, z: 0 }, yaw: 0, kinds: () => plain, gifts: () => gifts,
      canPut: (k) => !(k in left) || left[k] > 0, count: (k) => (k in left ? left[k] : null), onPlaced: (k) => { if (k in left) left[k]--; },
    });
    await vi.waitFor(() => expect(mode.building).not.toBeNull());
    const b = mode.building!, press = (el: Element | null) => (el as HTMLElement).dispatchEvent(new Event('pointerdown'));
    const shown = () => [...document.querySelectorAll('#buildBar button')].map((x) => (x as HTMLElement).dataset.group ?? (x as HTMLElement).dataset.family ?? (x as HTMLElement).dataset.kind ?? x.className.split(' ')[0]);
    const row = () => [...document.querySelectorAll('#buildSwatch [data-kind]')].map((x) => (x as HTMLElement).dataset.kind);
    // the house first: its families, the tools; every group as wide as the widest (the yard: fence, gate, lamp, bench)
    expect(shown()).toEqual(['house', 'garden', 'yard', 'floor', 'wall', 'window', 'door', 'cot', 'table', 'erase', 'spin', 'undo']);
    expect(document.getElementById('buildBar')!.style.getPropertyValue('--n')).toBe(String(3 + 6 + 3));
    expect(groupOf(familyOf('gingerwall'))).toBe('house'); expect(familyOf('vane')).toBe('lamp'); expect(familyOf('stump')).toBe('bench');
    press(document.querySelector('#buildBar [data-group="garden"]'));
    expect(shown()).toEqual(['house', 'garden', 'yard', 'path', 'flowerbed', 'bed', 'feeder', 'erase', 'spin', 'undo']);
    press(document.querySelector('#buildBar [data-group="yard"]'));
    expect(shown()).toEqual(['house', 'garden', 'yard', 'fence', 'lamp', 'gate', 'bench', 'erase', 'spin', 'undo']);
    // a family of several kinds: its row over the bar, the pictures of the kinds (./icons.ts); a kind chosen - on its button
    press(document.querySelector('#buildBar [data-group="house"]'));
    press(document.querySelector('#buildBar [data-family="wall"]'));
    expect(row()).toEqual(['wall', 'wall_rose', 'wall_sky', 'wall_lilac', 'logwall']);
    expect((document.querySelector('#buildSwatch [data-kind="wall_lilac"] img') as HTMLImageElement).getAttribute('src')).toBe('build-icons/wall_lilac.webp');
    expect(document.querySelector('#buildSwatch [data-kind="wall_lilac"] .n')!.textContent).toBe('1');
    expect(document.querySelector('#buildSwatch [data-kind="wall"] .n')).toBeNull();         // a plain kind: no number
    press(document.querySelector('#buildSwatch [data-kind="wall_lilac"]'));
    expect(document.getElementById('buildSwatch')!.className).toBe('hidden');
    const wallBtn = document.querySelector('#buildBar [data-family="wall"]') as HTMLElement;
    expect(wallBtn.dataset.kind).toBe('wall_lilac');
    expect(wallBtn.querySelector('img')!.getAttribute('src')).toBe('build-icons/wall_lilac.webp');
    expect(wallBtn.classList.contains('sel')).toBe(true);
    // one put: none left - its number 0, dimmed, still there; a second is not put
    expect(b.put(0, 0, 'wall_lilac')).toBe(true);
    expect(wallBtn.querySelector('.n')!.textContent).toBe('0');
    expect(wallBtn.classList.contains('none')).toBe(true);
    expect(b.put(1, 0, 'wall_lilac')).toBe(false);
    b.close();
    await end;
  });
  it('the plain kinds only: the groups that have them, no row for a family of one kind', async () => {
    const g = host(), view = createBuildView(SIZE), ws: Record<string, unknown> = {};
    const end = openBuild(g as never, { ws, size: SIZE, view, stage: g.stage, origin: { x: 0, y: 0, z: 0 }, yaw: 0, kinds: () => ['wall', 'door'], gifts: () => [] });
    await vi.waitFor(() => expect(mode.building).not.toBeNull());
    expect(document.querySelectorAll('#buildBar button')).toHaveLength(6);          // «Дім», wall, door, the eraser, 🔄, ↩️
    (document.querySelector('#buildBar [data-family="door"]') as HTMLElement).dispatchEvent(new Event('pointerdown'));
    expect(document.getElementById('buildSwatch')!.className).toBe('hidden');
    mode.building!.close();
    await end;
  });
  it('«Скасувати» takes the last change back, one by one: a piece put - away, a piece taken - back as it stood; dim when none', async () => {
    const g = host(), view = createBuildView(SIZE), ws: Record<string, unknown> = {}, erased: string[] = [];
    const end = openBuild(g as never, { ws, size: SIZE, view, stage: g.stage, origin: { x: 0, y: 0, z: 0 }, yaw: 0, kinds: () => ['wall', 'door'], onErased: (_x, _z, k) => erased.push(k) });
    await vi.waitFor(() => expect(mode.building).not.toBeNull());
    const b = mode.building!, undoBtn = document.querySelector('#buildBar .undo') as HTMLElement;
    expect(undoBtn.classList.contains('none')).toBe(true);
    b.put(1, 1, 'wall', 0); b.put(1, 1, 'door', 3); b.erase(1, 1);
    expect(b.grid.cols[1 + 6]).toEqual([{ kind: 'wall', rot: 0 }]);
    expect(undoBtn.classList.contains('none')).toBe(false);
    undoBtn.dispatchEvent(new Event('pointerdown'));          // the door taken away comes back, turned as it stood
    expect(b.grid.cols[1 + 6]).toEqual([{ kind: 'wall', rot: 0 }, { kind: 'door', rot: 3 }]);
    expect(b.undo()).toBe(true);                              // the door put - away again (the place told, as by the eraser)
    expect(b.undo()).toBe(true);                              // the wall put - away
    expect(b.grid.cols[1 + 6]).toEqual([]);
    expect(erased).toEqual(['door', 'door', 'wall']);
    expect(b.undo()).toBe(false);
    expect(undoBtn.classList.contains('none')).toBe(true);
    expect(ws.build).toBeDefined();                           // every take-back written, as every change
    b.close(); await end;
  });
  it('🔄 turns the piece, not the view: the camera turned round the plot keeps the turn she chose', async () => {
    const g = host(), view = createBuildView(SIZE), ws: Record<string, unknown> = {};
    const end = openBuild(g as never, { ws, size: SIZE, view, stage: g.stage, origin: { x: 0, y: 0, z: 0 }, yaw: 0, kinds: () => ['bench'] });
    await vi.waitFor(() => expect(mode.building).not.toBeNull());
    const b = mode.building!, press = (sel: string) => (document.querySelector(sel) as HTMLElement).dispatchEvent(new Event('pointerdown'));
    expect(b.spin()).toBe(0);
    press('#buildBar .spin'); press('#buildBar .spin');
    expect(b.spin()).toBe(2);
    press('#buildSide button:nth-child(2)');                  // the view turned a quarter
    expect(b.spin()).toBe(2);
    // a tap puts it with its own turn
    const t = g.camTask as { target: THREE.Vector3; yaw: number; pitch: number; dist: number };
    g.camera.position.set(t.target.x + Math.sin(t.yaw) * Math.cos(t.pitch) * t.dist, t.target.y + Math.sin(t.pitch) * t.dist, t.target.z + Math.cos(t.yaw) * Math.cos(t.pitch) * t.dist);
    g.camera.lookAt(t.target); g.camera.updateMatrixWorld();
    const cell = b.cells().find((c) => c.x === 2 && c.z === 2)!, c = document.getElementById('c')!;
    for (const type of ['pointerdown', 'pointerup']) c.dispatchEvent(Object.assign(new Event(type), { clientX: cell.sx, clientY: cell.sy, pointerId: 7 }));
    expect(b.grid.cols[2 + 2 * 6]).toEqual([{ kind: 'bench', rot: 2 }]);
    b.close(); await end;
  });
  it('a field of a later version: the building does not open, nothing written over it', async () => {
    const g = host(), later = { v: BUILD_VERSION + 1, cells: 'x' }, ws: Record<string, unknown> = { build: later };
    expect(await openBuild(g as never, { ws, size: SIZE, view: createBuildView(SIZE), stage: g.stage, origin: { x: 0, y: 0, z: 0 }, yaw: 0, kinds: () => ['wall'] })).toBeNull();
    expect(ws.build).toBe(later);
    expect(g.busy).toBe(false);
  });
});
