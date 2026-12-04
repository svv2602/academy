// @vitest-environment happy-dom
// The drawing of the fairies (./drawing.ts, PLAY-50): where its things stand, the glade's mushroom and drawing, its tree.
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultWorld } from '../../core/save';
import type { Game } from '../../game/context';
import { Butterflies } from '../../game/butterflies';
import { markOf, setMark } from '../../game/marks';
import { mulberry32 } from '../../core/util';
import { createWorldScope } from '../../game/scope';
import { drawingView } from '../../ui/drawing-view';
import { COLLECT, OAKS } from './collect';
import { ANSWER_MUSHROOM, CRACK, DRAWING_TREE, GLADE_TREE, TREE_KIND, treeMushrooms, treeTrunks, treeView } from './drawing-place';
import { DRAWING_MARK, FIREFLY_S, FLY_S, SHOW_S, createDrawing } from './drawing';
import { GLADE_RING_R, gladeRocks } from './hiding';
import { GLADE, MYSTERY_SPOTS } from './layout';
import { QUESTS } from './quests';
import { READ_PLACES } from './read-places';
import { NEAR_TREES, placeTrees } from './scenery';
import { pathDist } from './terrain';

vi.mock('../../core/audio', async (orig) => ({ ...(await orig<typeof import('../../core/audio')>()), sfx: () => {} }));

const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('the places of the drawing of the fairies', () => {
  it('its tree: by the path in sight of it, away from the glade, the pond\'s place of reading, the feathers, the stones, the stars', () => {
    const d = pathDist(DRAWING_TREE.x, DRAWING_TREE.z);
    expect(d, 'aside the path, not on it').toBeGreaterThan(3.5);
    expect(d, 'in sight of the path').toBeLessThan(8);
    expect(far(DRAWING_TREE, GLADE), 'the lead\'s 25 m from the glade').toBeGreaterThan(25);
    expect(far(DRAWING_TREE, READ_PLACES.find((p) => p.id === 'pond')!)).toBeGreaterThan(10);
    for (const f of COLLECT.items.filter((i) => i.kind === 'feather')) expect(far(DRAWING_TREE, f), 'a feather').toBeGreaterThan(10);
    // the stream with the stones runs before the mushroom king (./index.ts STONES_AT, 4.5 m on his heading)
    const king = QUESTS.find((q) => q.id === 'mushking')!;
    expect(far(DRAWING_TREE, { x: king.x + Math.sin(king.heading) * 4.5, z: king.z + Math.cos(king.heading) * 4.5 })).toBeGreaterThan(8);
    for (const q of QUESTS) expect(far(DRAWING_TREE, q), q.id).toBeGreaterThan(8);
    for (const s of MYSTERY_SPOTS) expect(far(DRAWING_TREE, s)).toBeGreaterThan(4);
    for (const o of OAKS) expect(far(DRAWING_TREE, o)).toBeGreaterThan(6);
  });

  it('its two trunks across the view from the path, its two mushrooms both on the left as seen from there', () => {
    const { dir, right } = treeView(), [a, b] = treeTrunks();
    // across the view: the line between the trunks is square to the way from the path
    expect(Math.abs((b.x - a.x) * dir.x + (b.z - a.z) * dir.z)).toBeLessThan(1e-9);
    for (const m of treeMushrooms()) {
      const side = (m.x - DRAWING_TREE.x) * right.x + (m.z - DRAWING_TREE.z) * right.z;
      expect(side, 'on the left').toBeLessThan(-0.9);
      expect(pathDist(m.x, m.z)).toBeGreaterThan(1.6);
    }
  });

  it('the scenery stands the tree there: two trunks of the twisted kind, a tree of the valley none within 3 m', () => {
    const k = NEAR_TREES.findIndex((t) => t[0] === TREE_KIND);
    const { nearItems, placed, grove, drawing } = placeTrees(mulberry32(2024), 1);
    for (const t of treeTrunks()) {
      expect(nearItems[k].some((p) => p.x === t.x && p.z === t.z)).toBe(true);
      expect(drawing.some((p) => p.x === t.x && p.z === t.z && p.collide)).toBe(true);
    }
    expect([...placed, ...grove].filter((p) => far(p, DRAWING_TREE) < 3)).toEqual([]);
  });

  it('leaves the valley she knows as it was: the trees, and the chance the under-growth and the flowers are scattered by after them', () => {
    // A print of the layout without the tree of the drawing and of the next numbers of the scenery's chance, the same as
    // on dev before it (d754fd8b, 2026-12-04; the lead's word that day: the valley does not change for one tree). The
    // under-growth and the flowers are scattered after the trees by the same chance and by `placed` (./scenery.ts), so the
    // same print keeps them too. A print that changes: the valley moved - by a change meant for it, write the new one here.
    // Its numbers are rounded to a micrometre: Math.sin and Math.cos of V8 differ in the last bit between x64 (the runner
    // of CI) and arm64 (a Mac, a phone) - one tree's z, 7·10⁻¹⁵ m apart, at both densities, the same trees and choices
    // (red 1d4997ea, CI 47257353462; the same Node v22.23.5 on x64 under Rosetta gave it on a Mac).
    const print = (density: number) => {
      const rnd = mulberry32(2024), r = placeTrees(rnd, density);
      const near = r.nearItems.map((l) => l.filter((p) => !r.drawing.some((d) => d.x === p.x && d.z === p.z)));
      const s = JSON.stringify({ near, far: r.farItems, placed: r.placed, grove: r.grove, swapped: r.swapped, next: [rnd(), rnd(), rnd()] },
        (_, v) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v));
      let h = 5381;
      for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
      return `${h.toString(16)}:${s.length}`;
    };
    expect(print(1), 'the computer').toBe('abc48e2d:22270');
    expect(print(0.75), 'the phone').toBe('38ffb1e3:16948');
  });

  it('the glade: the mushroom outside the tree\'s ring and inside the glade; the drawing in a crack, before the rocks', () => {
    expect(far(ANSWER_MUSHROOM, GLADE_TREE)).toBeGreaterThan(1.6);
    expect(far(ANSWER_MUSHROOM, GLADE)).toBeLessThan(GLADE.r);
    expect(far(CRACK, GLADE)).toBeLessThan(GLADE_RING_R);
    // between two rocks: the two nearest are about as far, and the drawing faces the middle of the glade
    const d = gladeRocks().map((r) => far(CRACK, r)).sort((x, y) => x - y);
    expect(d[1] - d[0]).toBeLessThan(0.05);
    expect(Math.abs(Math.atan2(Math.sin(CRACK.facing - Math.atan2(GLADE.x - CRACK.x, GLADE.z - CRACK.z)), 1))).toBeLessThan(1e-9);
  });
});

describe('the drawing of the fairies', () => {
  /** A tap on the drawing shown large: a press on it, then its click (./../../ui/drawing-view.ts closes on a tap begun on it). */
  const closeView = () => { const v = document.getElementById('drawingView'); v?.dispatchEvent(new Event('pointerdown')); v?.click(); };
  afterEach(() => { closeView(); vi.useRealTimers(); });

  function world(mark?: string) {
    const scene = new THREE.Scene(), ws = defaultWorld(), hero = new THREE.Object3D();
    if (mark) setMark(ws, DRAWING_MARK, mark, '2026-12-01');
    const lines: string[] = [], persist = vi.fn();
    const flies = new Butterflies(scene, 96, () => 0);
    const g = {
      scene, ws, hero: { root: hero }, flies, groundY: () => 0, touch: true, busy: false, started: () => true,
      sparks: { burst: () => {} }, persist, speech: { line: (k: string) => { lines.push(k); return Promise.resolve(); } },
    } as unknown as Game;
    const scope = createWorldScope(scene);
    const d = createDrawing(g, scope);
    const at = (p: { x: number; z: number }) => hero.position.set(p.x, 0, p.z);
    const on = (p: readonly number[]) => (q: THREE.Vector3) => (Math.hypot(q.x - p[0], q.y - p[1], q.z - p[2]) < 1e-6 ? 0 : 1000);
    let time = 0;
    const run = (s: number) => { for (let t = 0; t < s; t += 1 / 30) d.update(1 / 30, (time += 1 / 30)); };
    return { g, ws, d, at, on, run, lines, persist, flies, scope, scene };
  }

  it('the mushroom sends the butterfly to the crack, the drawing shows under it; a tap takes it, the cat says its signs once', () => {
    const t = world();
    t.at(GLADE);
    t.run(0.1);
    expect(t.d.debug.state()).toMatchObject({ mark: null, shown: 0 });
    // the drawing not shown yet takes no tap
    expect(t.d.tap(t.on(t.d.debug.spots.drawing))).toBe(false);
    expect(t.d.tap(t.on(t.d.debug.spots.mushroom))).toBe(true);
    expect(t.d.debug.state()).toMatchObject({ flying: true, mushroomTaps: 1 });
    t.run(FLY_S + SHOW_S + 0.2);
    expect(t.d.debug.state()).toMatchObject({ flying: false, shown: 1 });
    expect(t.d.tap(t.on(t.d.debug.spots.drawing))).toBe(true);
    expect(markOf(t.ws, DRAWING_MARK)?.v).toBe('found');
    expect(t.persist).toHaveBeenCalled();
    expect(drawingView.open).toBe(true);
    expect(t.lines).toEqual([]);
    // a tap on the drawing shown large closes it: then the cat's word, once
    closeView();
    expect(drawingView.open).toBe(false);
    expect(t.lines).toEqual(['drawing_find']);
    expect(markOf(t.ws, DRAWING_MARK)?.told).toBe(true);
    t.d.tap(t.on(t.d.debug.spots.drawing));
    closeView();
    expect(t.lines).toEqual(['drawing_find']);
    expect(markOf(t.ws, DRAWING_MARK)?.v).toBe('found');
  });

  it('the tree lets two fireflies out at every tap, before the drawing too; after it, its first tap is the mark «tree»', () => {
    const t = world();
    t.at({ x: DRAWING_TREE.x + 3, z: DRAWING_TREE.z });
    expect(t.d.tap(t.on(t.d.debug.spots.tree))).toBe(true);
    expect(t.d.debug.state()).toMatchObject({ treeTaps: 1, mark: null });
    expect(t.d.debug.state().fireflies).toBeCloseTo(FIREFLY_S);
    const ff = t.scene.getObjectByName('drawing-fireflies')!;
    t.run(1);
    expect(ff.visible).toBe(true);
    t.run(FIREFLY_S);
    expect(ff.visible).toBe(false);
    // with the drawing found
    setMark(t.ws, DRAWING_MARK, 'found', '2026-12-02');
    t.d.tap(t.on(t.d.debug.spots.tree));
    expect(markOf(t.ws, DRAWING_MARK)?.v).toBe('tree');
    t.d.tap(t.on(t.d.debug.spots.tree));
    expect(t.d.debug.state()).toMatchObject({ treeTaps: 3, mark: 'tree' });
  });

  it('takes no tap far from her, while the game is busy, or over the drawing shown large', () => {
    const t = world('found');
    expect(t.d.debug.state().shown).toBe(1);
    t.at({ x: DRAWING_TREE.x + 20, z: DRAWING_TREE.z });
    expect(t.d.tap(t.on(t.d.debug.spots.tree))).toBe(false);
    t.at(GLADE);
    (t.g as { busy: boolean }).busy = true;
    expect(t.d.tap(t.on(t.d.debug.spots.drawing))).toBe(false);
    (t.g as { busy: boolean }).busy = false;
    expect(t.d.tap(t.on(t.d.debug.spots.drawing))).toBe(true);
    expect(t.d.tap(t.on(t.d.debug.spots.mushroom))).toBe(false);
  });

  it('draws its glade things only near the glade; the tree\'s mushrooms one mesh; all gone with the world', () => {
    const t = world();
    t.at({ x: 0, z: 0 }); t.run(0.1);
    expect(t.scene.getObjectByName('drawing-mushroom')!.visible).toBe(false);
    t.at(GLADE); t.run(0.1);
    expect(t.scene.getObjectByName('drawing-mushroom')!.visible).toBe(true);
    expect(t.scene.getObjectByName('drawing-tree-mushrooms')).toBeTruthy();
    t.scope.dispose();
    expect(t.scene.children.filter((o) => o.name.startsWith('drawing'))).toEqual([]);
  });
});
