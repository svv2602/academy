/** The heroine's poses with her hands (./hero-acts.ts) and her frame with them (./player.ts). */
import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { input } from '../core/input';
import { Actor } from './actor';
import type { Game } from './context';
import { cheer, createHeroActs, faceCamera, heroActs, perform } from './hero-acts';
import { createPlayer } from './player';

vi.mock('../ui/ui', () => ({ el: { btnJump: { classList: { toggle: () => {} } }, btnDown: { classList: { toggle: () => {} } } }, setAct: () => {} }));
vi.mock('../core/audio', () => ({ sfx: () => {} }));
vi.mock('./ripple', () => ({ createRipple: () => ({ play() {}, update() {} }) }));

const clip = (name: string, d = 1) => new THREE.AnimationClip(name, d, [new THREE.NumberKeyframeTrack('.position[x]', [0, d], [0, 1])]);
const heroOf = () => {
  const model = new THREE.Object3D(), root = new THREE.Group(); root.add(model);
  return new Actor({ root, model, clips: new Map([['Idle', clip('Idle')], ['Walk', clip('Walk')], ['Run', clip('Run')], ['Jump', clip('Jump')], ['Plant', clip('Plant', 1)], ['Water', clip('Water', 2)], ['Nod', clip('Nod', 1)]]) });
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
});
