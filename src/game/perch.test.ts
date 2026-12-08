/** Places to sit up high (./perch.ts) and the heroine's frame with them (./player.ts). */
import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { input } from '../core/input';
import { Actor } from './actor';
import type { Game } from './context';
import { PERCH_CAM, PERCH_MIN, SIT, legsOf, perched, sitPose } from './perch';
import { createPlayer } from './player';

const act: (string | null)[] = [];
vi.mock('../ui/ui', () => ({ el: { btnJump: { classList: { toggle: () => {} } }, btnDown: { classList: { toggle: () => {} } } }, setAct: (k: string | null) => { act.push(k); } }));
vi.mock('../core/audio', () => ({ sfx: () => {} }));
vi.mock('./ripple', () => ({ createRipple: () => ({ play() {}, update() {} }) }));

/** A model with the legs of the UAL skeleton: pelvis, a thigh and a calf each side, pointing down. */
function legsModel() {
  const model = new THREE.Object3D(), pelvis = new THREE.Bone();
  pelvis.name = 'pelvis'; pelvis.position.y = 0.52; model.add(pelvis);
  for (const s of ['l', 'r']) {
    const thigh = new THREE.Bone(), calf = new THREE.Bone(), foot = new THREE.Bone();
    thigh.name = `thigh_${s}`; calf.name = `calf_${s}`; foot.name = `foot_${s}`;
    thigh.position.x = s === 'l' ? 0.08 : -0.08; calf.position.y = -0.25; foot.position.y = -0.24;
    pelvis.add(thigh); thigh.add(calf); calf.add(foot);
  }
  return model;
}
const clip = (name: string) => new THREE.AnimationClip(name, 1, [new THREE.NumberKeyframeTrack('.position[x]', [0, 1], [0, 1])]);

describe('the sitting pose', () => {
  it('the knees go forward, the feet come back under them, the body down onto the top', () => {
    const root = new THREE.Group(), model = legsModel(); root.add(model);
    const legs = legsOf(model)!;
    sitPose(root, model, legs, 0);
    root.updateMatrixWorld(true);
    const at = (n: string) => model.getObjectByName(n)!.getWorldPosition(new THREE.Vector3());
    expect(at('calf_l').z).toBeGreaterThan(0.2);                   // the knee in front of her (she faces +z)
    expect(at('foot_l').z).toBeLessThan(at('calf_l').z);           // the foot back under it
    expect(model.position.y).toBeCloseTo(-SIT.drop, 6);
    expect(legsOf(new THREE.Object3D())).toBeNull();
  });

  it('a place to sit: on a top PERCH_MIN over the relief, standing on it', () => {
    expect(perched(true, 2.2, 0, 2.2)).toBe(true);
    expect(perched(true, PERCH_MIN - 0.01, 0, PERCH_MIN - 0.01)).toBe(false);
    expect(perched(false, 2.2, 0, 2.5)).toBe(false);
  });
});

describe('sitting in the heroine\'s frame', () => {
  beforeEach(() => { Object.assign(input, { moveX: 0, moveY: 0, jump: false, jumpHeld: false, downHeld: false, act: false, tap: null }); act.length = 0; });

  it('on a roof: the button, a press - she sits and the camera draws back and up; a move stands her up, the camera back', () => {
    const root = new THREE.Group(), model = legsModel(); root.add(model);
    const hero = new Actor({ root, model, clips: new Map(['Idle', 'Walk', 'Run', 'Jump'].map((n) => [n, clip(n)] as const)) });
    const g = {
      hero, cat: { root: new THREE.Object3D() }, cam: { yaw: 0, focus: null }, camera: new THREE.PerspectiveCamera(),
      touch: false, started: () => true, speech: { repeat() {}, later() {} }, scene: new THREE.Scene(), busy: false, paused: false, auto: null,
      groundY: () => 0, ground: { resolve() {}, raycast: () => false, support: () => 2.2 }, camOverride: null, camPitchMin: null,
      world: { id: 'sweet' }, save: { gear: { wings: null }, pip: { told: [] } },
    } as unknown as Game;
    const p = createPlayer(g);
    root.position.y = 2.2;
    p.move(1 / 60, true); p.prompt(true, []);
    expect(act.at(-1)).toBe('perch_sit');
    input.act = true; p.prompt(true, []);
    expect(p.sitting).toBe(true);
    expect([g.camOverride, g.camPitchMin]).toEqual([PERCH_CAM.dist, PERCH_CAM.pitch]);
    hero.update(1 / 60);
    expect(model.position.y).toBeCloseTo(-SIT.drop, 6);
    p.move(1 / 60, true); p.prompt(true, []);
    expect(p.sitting).toBe(true);
    expect(act.at(-1)).toBeNull();
    input.moveY = 1; p.move(1 / 60, true);
    expect(p.sitting).toBe(false);
    expect([g.camOverride, g.camPitchMin]).toEqual([null, null]);
    expect(model.position.y).toBe(0);
  });
});
