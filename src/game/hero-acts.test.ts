/** The heroine's poses with her hands (./hero-acts.ts) and her frame with them (./player.ts). */
import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { input } from '../core/input';
import { Actor } from './actor';
import type { Game } from './context';
import { carry, cheer, createHeroActs, faceCamera, heroActs, perform } from './hero-acts';
import { carryIdle, groundClips } from './hero';
import { createPlayer } from './player';

vi.mock('../ui/ui', () => ({ el: { btnJump: { classList: { toggle: () => {} } }, btnDown: { classList: { toggle: () => {} } } }, setAct: () => {} }));
vi.mock('../core/audio', () => ({ sfx: () => {}, speaking: () => false }));
vi.mock('./ripple', () => ({ createRipple: () => ({ play() {}, update() {} }) }));

const clip = (name: string, d = 1) => new THREE.AnimationClip(name, d, [new THREE.NumberKeyframeTrack('.position[x]', [0, d], [0, 1])]);
const heroOf = () => {
  const model = new THREE.Object3D(), root = new THREE.Group(); root.add(model);
  return new Actor({ root, model, clips: new Map([['Idle', clip('Idle')], ['Walk', clip('Walk')], ['Run', clip('Run')], ['Jump', clip('Jump')], ['Plant', clip('Plant', 1)], ['Water', clip('Water', 2)], ['Nod', clip('Nod', 1)], ['Carry', clip('Carry')], ['CarryIdle', clip('CarryIdle')]]) });
};
const step = (hero: Actor, acts: { update(dt: number): void }, s: number) => { for (let t = 0; t < s; t += 1 / 60) { acts.update(1 / 60); hero.update(1 / 60); } };

describe('a pose of her hands', () => {
  beforeEach(() => { Object.assign(input, { moveX: 0, moveY: 0, jump: false, jumpHeld: false, downHeld: false, act: false, tap: null }); });

  it('the clips one after another, then Idle; facing what she does; a clip she has not is passed over', () => {
    const hero = heroOf(), acts = createHeroActs(hero);
    acts.perform(['Plant', 'Missing', 'Water'], { x: 1, z: 0 });
    expect(hero.heading).toBeCloseTo(Math.PI / 2, 6);
    expect(hero.playing).toBe('Plant');
    step(hero, acts, 1.1);
    expect(hero.playing).toBe('Water');
    expect(acts.acting).toBe(true);
    step(hero, acts, 2.1);
    expect(acts.acting).toBe(false);
  });

  it('in her frame: the frame gives her no clip of its own while it plays; a move ends it at once', () => {
    const hero = heroOf();
    const g = {
      hero, cat: { root: new THREE.Object3D() }, cam: { yaw: 0, focus: null }, camera: new THREE.PerspectiveCamera(),
      touch: false, started: () => true, speech: { repeat() {}, later() {} }, scene: new THREE.Scene(), busy: false, paused: false, auto: null,
      groundY: () => 0, ground: { resolve() {}, raycast: () => false }, world: { id: 'glade' }, save: { gear: { wings: null }, pip: { told: [] } },
    } as unknown as Game;
    const p = createPlayer(g);
    expect(heroActs.now).not.toBeNull();
    perform(['Plant', 'Water']);
    for (let i = 0; i < 30; i++) { p.move(1 / 60, true); hero.update(1 / 60); }
    expect(hero.playing).toBe('Plant');
    input.moveY = 1;
    p.move(1 / 60, true);
    expect(heroActs.now!.acting).toBe(false);
    expect(hero.playing).toBe('Run');
  });

  it('a screen that dresses her: she faces the camera wherever it goes, also paused; the nod outlasts the pause; then back', () => {
    const hero = heroOf();
    const camera = new THREE.PerspectiveCamera();
    const g = {
      hero, cat: { root: new THREE.Object3D() }, cam: { yaw: 0, focus: null }, camera,
      touch: false, started: () => true, speech: { repeat() {}, later() {} }, scene: new THREE.Scene(), busy: false, paused: true, auto: null,
      groundY: () => 0, ground: { resolve() {}, raycast: () => false }, world: { id: 'fairy' }, save: { gear: { wings: null }, pip: { told: [] } },
    } as unknown as Game;
    const p = createPlayer(g);
    hero.heading = 0.4; hero.root.rotation.y = 0.4;
    camera.position.set(0, 1, -5);
    faceCamera(true);
    p.move(1 / 60, false);
    expect(Math.abs(Math.atan2(Math.sin(hero.heading - Math.PI), Math.cos(hero.heading - Math.PI)))).toBeLessThan(1e-6);   // to -z
    camera.position.set(5, 1, 0);
    p.move(1 / 60, false);
    expect(hero.heading).toBeCloseTo(Math.PI / 2, 6);
    cheer();
    for (let i = 0; i < 30; i++) { p.move(1 / 60, false); hero.update(1 / 60); }
    expect(heroActs.now!.acting).toBe(true);
    expect(hero.playing).toBe('Nod');
    faceCamera(false);
    p.move(1 / 60, false);
    expect(hero.heading).toBeCloseTo(0.4, 6);
  });

  it('a scene has her carry: standing and walking by the carrying clips while any scene asks; then her own again', () => {
    const hero = heroOf();
    const g = {
      hero, cat: { root: new THREE.Object3D() }, cam: { yaw: 0, focus: null }, camera: new THREE.PerspectiveCamera(),
      touch: false, started: () => true, speech: { repeat() {}, later() {} }, scene: new THREE.Scene(), busy: false, paused: false, auto: null,
      groundY: () => 0, ground: { resolve() {}, raycast: () => false }, world: { id: 'fairy' }, save: { gear: { wings: null }, pip: { told: [] } },
    } as unknown as Game;
    const p = createPlayer(g);
    carry('leaf', true); carry('crown', true);
    p.move(1 / 60, true);
    expect(hero.playing).toBe('CarryIdle');
    input.moveY = 1;
    p.move(1 / 60, true);
    expect(hero.playing).toBe('Carry');
    carry('leaf', false);
    p.move(1 / 60, true);
    expect(hero.playing).toBe('Carry');   // the crown is still in her hands
    carry('crown', false);
    p.move(1 / 60, true);
    expect(hero.playing).toBe('Run');
  });
});

describe('standing with something in her hands', () => {
  it('Idle with the arms of the first frame of the carrying walk, held still; the rest of Idle as it is', () => {
    const q = (x: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), x).toArray();
    const idle = new THREE.AnimationClip('Idle_Loop', 2, [
      new THREE.QuaternionKeyframeTrack('upperarm_l.quaternion', [0, 2], [...q(0), ...q(0.1)]),
      new THREE.QuaternionKeyframeTrack('thigh_l.quaternion', [0, 2], [...q(0), ...q(0.2)]),
      new THREE.VectorKeyframeTrack('pelvis.position', [0, 2], [0, 0, 1, 0, 0, 1.02]),
    ]);
    const walk = new THREE.AnimationClip('Walk_Carry_Loop', 1, [
      new THREE.QuaternionKeyframeTrack('upperarm_l.quaternion', [0, 1], [...q(1), ...q(1.3)]),
      new THREE.QuaternionKeyframeTrack('thigh_l.quaternion', [0, 1], [...q(0.5), ...q(-0.5)]),
    ]);
    const c = carryIdle(idle, walk);
    expect(c.name).toBe('CarryIdle');
    expect(c.duration).toBe(2);
    const arm = c.tracks.find((t) => t.name === 'upperarm_l.quaternion')!;
    expect(Array.from(arm.values)).toEqual([...q(1), ...q(1)].map((v) => Math.fround(v)));
    expect(Array.from(c.tracks.find((t) => t.name === 'thigh_l.quaternion')!.values)).toEqual(Array.from(idle.tracks[1].values));
    expect(c.tracks.find((t) => t.name === 'pelvis.position')).toBeDefined();
  });
});

describe('her clips put down on the ground', () => {
  it('a clip whose feet stand over Idle\'s ground goes down by that much, on the pelvis\'s z (the library\'s up)', () => {
    const model = new THREE.Object3D(), parent = new THREE.Object3D(), pelvis = new THREE.Object3D(), foot = new THREE.Object3D();
    parent.rotation.x = -Math.PI / 2; parent.scale.setScalar(0.01);     // z up, centimetres, as the library's armature
    pelvis.name = 'pelvis'; foot.name = 'foot_l'; foot.position.set(0, 0, -90);
    model.add(parent); parent.add(pelvis); pelvis.add(foot);
    const at = (name: string, z: number) => new THREE.AnimationClip(name, 1, [new THREE.VectorKeyframeTrack('pelvis.position', [0, 1], [0, 0, z, 0, 0, z])]);
    const clips = new Map([['Idle', at('Idle', 90)], ['Crouch', at('Crouch', 95)], ['Walk', at('Walk', 97)]]);
    groundClips(model, clips, ['Crouch']);
    expect(clips.get('Crouch')!.tracks[0].values[2]).toBeCloseTo(90, 4);
    expect(clips.get('Crouch')!.tracks[0].values[5]).toBeCloseTo(90, 4);
    expect(clips.get('Walk')!.tracks[0].values[2]).toBe(97);      // not named: as it was
    expect(clips.get('Idle')!.tracks[0].values[2]).toBe(90);
  });
});
