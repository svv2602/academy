// The niche of the two halves of a little key (./niche.ts, PLAY-56): its places, the halves picked up, the niche opened.
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { defaultWorld } from '../../core/save';
import type { Game } from '../../game/context';
import { markOf, setMark } from '../../game/marks';
import { createWorldScope } from '../../game/scope';
import { CRACK, DRAWING_TREE, treeTrunks } from './drawing-place';
import { DRAWING_MARK } from './drawing';
import { cachePlaces } from './fox-cache';
import { gladeRocks } from './hiding';
import { NICHE_MARK, OPEN_S, createNiche, halvesOf, nichePlaces } from './niche';
import { pathDist } from './terrain';

vi.mock('../../core/audio', async (orig) => ({ ...(await orig<typeof import('../../core/audio')>()), sfx: () => {}, willSay: () => true }));

const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('the places of the niche', () => {
  it('the first half before the crack of the drawing, the second in the roots before the trunks, the niche on the right pillar outside', () => {
    const P = nichePlaces();
    expect(far(P.half1, CRACK)).toBeCloseTo(0.75, 6);
    expect(far(P.half2, DRAWING_TREE)).toBeCloseTo(Math.hypot(0.75, 0.3), 6);
    for (const t of treeTrunks()) expect(far(P.half2, t), 'off a trunk').toBeGreaterThan(0.5);
    // not where the fox's ribbon or her bush lie (PLAY-55)
    const F = cachePlaces();
    for (const p of [F.places.mushrooms.at, F.places.hollow.at, F.bush, F.find]) expect(far(P.half2, p)).toBeGreaterThan(0.8);
    // the door stands on the face of the right pillar, outside the ring of rocks; she stands before it, off every rock
    const pillar = gladeRocks().at(-1)!;
    expect(far(P.pillar, pillar)).toBeLessThan(1e-9);
    expect(far(P.door, pillar)).toBeGreaterThan(pillar.r - 0.1);
    for (const r of gladeRocks()) expect(far(P.stand, r), 'she stands off the rocks').toBeGreaterThan(r.r + 0.3);
    expect(pathDist(P.half2.x, P.half2.z)).toBeGreaterThan(1.5);
  });
});

describe('the halves and the niche', () => {
  function world(drawing: string | null = 'tree') {
    const scene = new THREE.Scene(), ws = defaultWorld();
    if (drawing) setMark(ws, DRAWING_MARK, drawing, '2026-12-04');
    const lines: string[] = [], persist = vi.fn(), inside = vi.fn();
    const g = { scene, ws, groundY: () => 0, sparks: { burst: () => {} }, persist, speech: { line: (k: string) => { lines.push(k); return Promise.resolve(); } } } as unknown as Game;
    const scope = createWorldScope(scene);
    const n = createNiche({ g, ws }, scope, inside);
    const spot = (i: number) => n.spots[i];
    return { n, ws, lines, inside, spot, scene, scope };
  }

  it('picked up in any order: the cat says the first half only; both - the niche opens by the action button, once, and what lies inside comes', () => {
    const t = world();
    expect(t.n.debug.state().shown).toEqual({ half1: true, half2: true });
    expect(t.spot(2).on()).toBe(false);
    t.spot(1).run();
    expect(markOf(t.ws, NICHE_MARK)?.v).toBe('half2');
    expect(t.lines).toEqual(['niche_half']);
    expect(t.spot(1).on()).toBe(false);
    t.spot(0).run();
    expect(markOf(t.ws, NICHE_MARK)?.v).toBe('both');
    expect(t.lines).toEqual(['niche_half']);
    expect(t.spot(2).on()).toBe(true);
    t.spot(2).run();
    expect(t.lines).toEqual(['niche_half', 'niche_open']);
    for (let s = 0; s < OPEN_S + 0.2; s += 1 / 30) t.n.update(1 / 30);
    expect(t.n.debug.state()).toMatchObject({ mark: 'open', halves: 2, opened: 1 });
    expect(t.inside).toHaveBeenCalledTimes(1);
    expect(t.spot(2).on()).toBe(false);
  });

  it('a half shows only once its place is found: the first after the drawing, the second after its tree', () => {
    expect(world(null).n.debug.state().shown).toEqual({ half1: false, half2: false });
    expect(world('found').n.debug.state().shown).toEqual({ half1: true, half2: false });
    expect([null, 'half1', 'half2', 'both', 'open', 'x'].map(halvesOf)).toEqual([0, 1, 1, 2, 2, 0]);
  });

  it('two meshes, one by the waterfall and one by the tree, gone with the world', () => {
    const t = world();
    const names = () => t.scene.children.map((o) => o.name).filter((x) => x.startsWith('niche'));
    expect(names().sort()).toEqual(['niche-fall', 'niche-tree']);
    expect((t.scene.getObjectByName('niche-fall') as THREE.InstancedMesh).count).toBe(3);
    // the mesh by the tree draws only while its half lies there
    const tree = () => t.scene.getObjectByName('niche-tree')!;
    expect(tree().visible).toBe(true);
    t.n.spots[1].run();
    expect(tree().visible).toBe(false);
    expect(world('found').scene.getObjectByName('niche-tree')!.visible).toBe(false);
    t.scope.dispose();
    expect(names()).toEqual([]);
  });
});
