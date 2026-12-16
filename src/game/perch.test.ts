/** Places to sit up high (./perch.ts) and the heroine's frame with them (./player.ts). */
import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { input } from '../core/input';
import { Actor } from './actor';
import type { Game } from './context';
import { EDGE_IN, LEDGE_DROP, PERCH_CAM, PERCH_MIN, SEAT, edgeOf, onLedge, perched, perchedSwim, sinkOf } from './perch';
import { createPlayer } from './player';

const act: (string | null)[] = [];
vi.mock('../ui/ui', () => ({ el: { btnJump: { classList: { toggle: () => {} } }, btnDown: { classList: { toggle: () => {} } } }, setAct: (k: string | null) => { act.push(k); } }));
vi.mock('../core/audio', () => ({ sfx: () => {}, speaking: () => false }));
vi.mock('./ripple', () => ({ createRipple: () => ({ play() {}, update() {} }) }));

/** A model with a pelvis bone (the UAL skeleton's), 0.5 m over her feet. */
function legsModel() {
  const model = new THREE.Object3D(), pelvis = new THREE.Bone();
  pelvis.name = 'pelvis'; pelvis.position.set(0, 0, 0.5); pelvis.rotation.x = -Math.PI / 2; model.add(pelvis);
  pelvis.position.set(0, 0.5, 0);
  return model;
}
/** A clip whose pelvis stands at the height `z` of its parent's up axis (the library's clips carry it in z). */
const clip = (name: string, z = 0.877) => new THREE.AnimationClip(name, 1, [new THREE.VectorKeyframeTrack('pelvis.position', [0, 1], [0, 0.5, z, 0, 0.5, z])]);

describe('the edge of a top and the body going down with the clip', () => {
  it('the nearest edge round her: its direction and how far', () => {
    // (a sloping roof: she is put on its height at the edge - ./player.ts sit)
    // a round top of radius 2 at (0, 0), 3 m up; she stands 1.5 m east of its middle
    const topAt = (x: number, z: number) => (Math.hypot(x, z) <= 2 ? 3 : 0);
    const e = edgeOf(topAt, 1.5, 0, 3)!;
    expect(e.dir).toBeCloseTo(Math.PI / 2, 5);            // east: atan2(dx, dz) of +x
    expect(e.d).toBeGreaterThan(0.4); expect(e.d).toBeLessThan(0.7);
    expect(edgeOf(() => 3, 0, 0, 3)).toBeNull();           // a top wider than she looks: no edge
  });

  it('down with the pelvis: nothing standing, all of it seated, never more', () => {
    expect(sinkOf(0.877, 0.877, 0.542, 0.3)).toBe(0);
    expect(sinkOf(0.542, 0.877, 0.542, 0.3)).toBeCloseTo(0.3, 9);
    expect(sinkOf(0.7095, 0.877, 0.542, 0.3)).toBeCloseTo(0.15, 9);
    expect(sinkOf(0.4, 0.877, 0.542, 0.3)).toBeCloseTo(0.3, 9);
  });

  it('a place to sit: on a top PERCH_MIN over the relief, standing on it', () => {
    expect(perched(true, 2.2, 0, 2.2)).toBe(true);
    expect(perched(true, PERCH_MIN - 0.01, 0, PERCH_MIN - 0.01)).toBe(false);
    expect(perched(false, 2.2, 0, 2.5)).toBe(false);
  });
});

describe('the ledges of the sky and the tops under water (the customer\'s «1,2,3,4 - да» of 2026-12-09)', () => {
  // an island of radius 5 at (0, 0), its ground 0, the sea of clouds 22 m under it
  const island = (x: number, z: number) => (Math.hypot(x, z) <= 5 ? 0 : -22);
  it('a ledge: on the relief by an edge LEDGE_DROP deep; a step of a hill is not one, nor the middle of the island', () => {
    expect(onLedge(true, 0, 0, 0, island, 4, 0)).toBe(true);
    expect(onLedge(true, 0, 0, 0, island, 2.7, 0)).toBe(false);          // the edge 2.3 m off: not at the rail yet
    expect(onLedge(true, 0, 0, 0, island, 0, 0)).toBe(false);            // the edge farther than she looks
    expect(onLedge(false, 0, 0, 0.5, island, 4, 0)).toBe(false);         // in the air
    expect(onLedge(true, 0, 0, 0, (x, z) => (Math.hypot(x, z) <= 5 ? 0 : -(LEDGE_DROP - 0.5)), 4, 0)).toBe(false);
  });
  it('under water: over a top PERCH_MIN over the floor, not rising', () => {
    expect(perchedSwim(3.2, 0, 0)).toBe(true);
    expect(perchedSwim(3.2, 0, 0.5)).toBe(false);
    expect(perchedSwim(1, 0, 0)).toBe(false);
  });
});

describe('sitting in the heroine\'s frame', () => {
  beforeEach(() => { Object.assign(input, { moveX: 0, moveY: 0, jump: false, jumpHeld: false, downHeld: false, act: false, tap: null }); act.length = 0; });

  it('on a roof: the button; pressed - to its edge, facing out, sitting down; the camera back and up; a move - she gets up, then walks', () => {
    const root = new THREE.Group(), model = legsModel(); root.add(model);
    const clips = new Map<string, THREE.AnimationClip>([...['Walk', 'Run', 'Jump', 'SitUp', 'SitDown'].map((n) => [n, clip(n)] as const), ['Idle', clip('Idle')], ['Sit', clip('Sit', 0.542)]]);
    const hero = new Actor({ root, model, clips });
    // a round roof of radius 2 at (0, 0), 2.2 m up; she stands 1 m north of its middle
    const roof = (x: number, z: number, feet: number) => (Math.hypot(x, z) <= 2 && feet >= 2.2 - 0.35 ? 2.2 : null);
    const g = {
      hero, cat: { root: new THREE.Object3D() }, cam: { yaw: 0, focus: null }, camera: new THREE.PerspectiveCamera(),
      touch: false, started: () => true, speech: { repeat() {}, later() {} }, scene: new THREE.Scene(), busy: false, paused: false, auto: null,
      groundY: () => 0, ground: { resolve() {}, raycast: () => false, support: roof }, camOverride: null, camPitchMin: null,
      world: { id: 'sweet' }, save: { gear: { wings: null }, pip: { told: [] } },
    } as unknown as Game;
    const p = createPlayer(g);
    root.position.set(0, 2.2, 1);
    p.move(1 / 60, true); p.prompt(true, []);
    expect(act.at(-1)).toBe('perch_sit');
    input.act = true; p.prompt(true, []);
    expect(p.sitting).toBe(true);
    expect(Math.hypot(root.position.x, root.position.z)).toBeCloseTo(2 - EDGE_IN, 0);      // at the edge
    expect(Math.abs(Math.atan2(Math.sin(hero.heading), Math.cos(hero.heading)))).toBeLessThan(0.3);   // facing out (north, +z)
    expect([g.camOverride, g.camPitchMin]).toEqual([PERCH_CAM.dist, PERCH_CAM.pitch]);
    for (let i = 0; i < 120; i++) { p.move(1 / 60, true); hero.update(1 / 60); }
    expect(hero.playing).toMatch(/Sit/);
    expect(model.position.y).toBeLessThan(-0.1);                                            // down with the pelvis
    p.prompt(true, []);
    expect(act.at(-1)).toBeNull();
    // a move: she gets up first (stays where she is), then she is free
    input.moveY = 1;
    const at = root.position.clone();
    p.move(1 / 60, true);
    expect(p.sitting).toBe(false);
    expect([g.camOverride, g.camPitchMin]).toEqual([null, null]);
    p.move(1 / 60, true);
    expect(root.position.distanceTo(at)).toBeLessThan(1e-6);
    for (let i = 0; i < 120; i++) { p.move(1 / 60, true); hero.update(1 / 60); }
    expect(model.position.y).toBe(0);
    expect(root.position.distanceTo(at)).toBeGreaterThan(0.1);
    void SEAT;
  });

  const rig = () => {
    const root = new THREE.Group(), model = legsModel(); root.add(model);
    const clips = new Map<string, THREE.AnimationClip>([...['Walk', 'Run', 'Jump', 'SitUp', 'SitDown'].map((n) => [n, clip(n)] as const), ['Idle', clip('Idle')], ['Sit', clip('Sit', 0.542)]]);
    return { root, model, hero: new Actor({ root, model, clips }) };
  };
  const gameOf = (hero: Actor, ground: object, extra: object = {}) => ({
    hero, cat: { root: new THREE.Object3D() }, cam: { yaw: 0, focus: null }, camera: new THREE.PerspectiveCamera(),
    touch: false, started: () => true, speech: { repeat() {}, later() {} }, scene: new THREE.Scene(), busy: false, paused: false, auto: null,
    ground: { resolve() {}, raycast: () => false, ...ground }, camOverride: null, camPitchMin: null,
    world: { id: 'sky' }, save: { gear: { wings: null }, pip: { told: [] } }, ...extra,
  } as unknown as Game);

  it('a ledge of an island: the button by its edge; pressed - on the rail of clouds at the edge, facing out; she stays up there; a move - she gets up', () => {
    const { root, hero } = rig();
    const g = gameOf(hero, { ledges: true, seatAt: () => 1.0 }, { groundY: (x: number, z: number) => (Math.hypot(x, z) <= 5 ? 0 : -22) });
    const p = createPlayer(g);
    root.position.set(0, 0, 3.6);
    p.move(1 / 60, true); p.prompt(true, []);
    expect(act.at(-1)).toBe('perch_sit');
    input.act = true; p.prompt(true, []);
    expect(p.sitting).toBe(true);
    expect(Math.hypot(root.position.x, root.position.z)).toBeCloseTo(5 - EDGE_IN, 0);
    expect(root.position.y).toBe(1.0);                                                    // on the rail of clouds
    for (let i = 0; i < 120; i++) { p.move(1 / 60, true); hero.update(1 / 60); }
    expect(root.position.y).toBe(1.0);                                                    // no fall while she sits
    input.moveY = 1; p.move(1 / 60, true);
    expect(p.sitting).toBe(false);
  });

  it('the button: over the treat of the pet walking after her, under a spot of the world', () => {
    const { root, hero } = rig();
    const treat = { pos: new THREE.Vector3(0, 0, 3.6), r: 2.2, label: 'treat', on: () => true, run: () => {} };
    const world = { pos: new THREE.Vector3(0, 0, 3.6), r: 2.2, label: 'talk', on: () => true, run: () => {} };
    const g = gameOf(hero, { ledges: true, seatAt: () => 1.0 }, { groundY: (x: number, z: number) => (Math.hypot(x, z) <= 5 ? 0 : -22), pets: { spots: [treat] } });
    const p = createPlayer(g);
    root.position.set(0, 0, 3.6);
    p.move(1 / 60, true); p.prompt(true, [treat] as never);
    expect(act.at(-1)).toBe('perch_sit');
    p.prompt(true, [treat, world] as never);
    expect(act.at(-1)).toBe('talk');
  });

  it('the same edge in a world of no ledges: no button', () => {
    const { root, hero } = rig();
    const g = gameOf(hero, {}, { groundY: (x: number, z: number) => (Math.hypot(x, z) <= 5 ? 0 : -22) });
    const p = createPlayer(g);
    root.position.set(0, 0, 3.6);
    p.move(1 / 60, true); p.prompt(true, []);
    expect(act.at(-1)).toBeNull();
  });

  it('under water: over a rock she floats, the button; pressed - she sits on its top and stays; the button up stands her up', () => {
    const { root, hero } = rig();
    const rock = (x: number, z: number, feet: number) => (Math.hypot(x, z) <= 2 && feet >= 3 - 1 ? 3 : null);
    const g = gameOf(hero, { support: rock }, { groundY: () => 0, world: { id: 'sea', move: { kind: 'swim', height: 0.9 } } });
    const p = createPlayer(g);
    root.position.set(0, 3.9, 1);
    for (let i = 0; i < 10; i++) p.move(1 / 60, true);
    p.prompt(true, []);
    expect(act.at(-1)).toBe('perch_sit');
    input.act = true; p.prompt(true, []);
    expect(p.sitting).toBe(true);
    for (let i = 0; i < 60; i++) { p.move(1 / 60, true); hero.update(1 / 60); }
    expect(root.position.y).toBeCloseTo(3, 5);                                             // on the rock, not swimming over it
    expect(hero.playing).toMatch(/Sit/);
    Object.assign(input, { jump: true, jumpHeld: true }); p.move(1 / 60, true);
    expect(p.sitting).toBe(false);
  });
});
