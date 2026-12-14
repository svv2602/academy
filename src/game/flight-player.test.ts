/** The flight on bought wings in the player (./player.ts with ./flight-wings.ts): who flies, how high, the buttons up there. */
import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { input } from '../core/input';
import { GRAVITY, tuning } from '../core/tuning';
import { Actor } from './actor';
import type { Game } from './context';
import { OTHER_CEILING, OWN_CEILING } from './flight-wings';
import { GLIDE_PACE, LAND_UPRIGHT, createPlayer, type Spot } from './player';

const act: (string | null)[] = [];
const down = vi.hoisted(() => ({ hidden: true }));
vi.mock('../ui/ui', () => ({
  el: { btnJump: { classList: { toggle: () => {} } }, btnDown: { classList: { toggle: (_c: string, on: boolean) => { down.hidden = on; } } } },
  setAct: (k: string | null) => { act.push(k); },
}));
vi.mock('../core/audio', () => ({ sfx: () => {} }));
vi.mock('./ripple', () => ({ createRipple: () => ({ play() {}, update() {} }) }));

const clip = (name: string) => new THREE.AnimationClip(name, 1, [new THREE.NumberKeyframeTrack('.position[x]', [0, 1], [0, 1])]);

function makeGame(wings: string | null, world = 'fairy', told: string[] = [], names = ['Idle', 'Walk', 'Run', 'Jump']) {
  const model = new THREE.Object3D(), root = new THREE.Group();
  root.add(model);
  const hero = new Actor({ root, model, clips: new Map(names.map((n) => [n, clip(n)] as const)) });
  const later: string[] = [];
  const g = {
    hero, cat: { root: new THREE.Object3D() }, cam: { yaw: 0, focus: null }, camera: new THREE.PerspectiveCamera(),
    touch: false, started: () => true, speech: { repeat() {}, later: (k: string) => { later.push(k); } }, scene: new THREE.Scene(), busy: false, paused: false, auto: null,
    groundY: () => 0, ground: { resolve() {}, raycast: () => false },
    world: { id: world }, save: { gear: { wings }, pip: { told } },
  } as unknown as Game;
  return { g, hero, later, player: createPlayer(g) };
}
const run = (p: ReturnType<typeof makeGame>, s: number, canMove = true) => {
  let top = 0;
  for (let t = 0; t < s; t += 1 / 60) { p.player.move(1 / 60, canMove); top = Math.max(top, p.hero.root.position.y); }
  return top;
};
const jumpTop = (tuning.jump * tuning.jump) / (2 * GRAVITY);

describe('the flight on bought wings in the player', () => {
  beforeEach(() => { Object.assign(input, { moveX: 0, moveY: 0, jump: false, jumpHeld: false, downHeld: false, act: false, tap: null }); act.length = 0; down.hidden = true; });

  it('the butterfly\'s wings, the button held: up to 6 m in the first world, 4 m in another, 6 m in the hub', () => {
    for (const [world, ceiling] of [['fairy', OWN_CEILING], ['forest', OTHER_CEILING], ['hub', OWN_CEILING]] as const) {
      const p = makeGame('wings_butterfly', world);
      input.jump = true; input.jumpHeld = true;
      const top = run(p, 8);
      expect(top, world).toBeGreaterThan(ceiling - 0.1);
      expect(top, world).toBeLessThanOrEqual(ceiling + 1e-6);
      expect(p.player.grounded).toBe(false);
    }
  });

  it('let go, she glides down and lands; the free petals and no wings only jump', () => {
    const p = makeGame('wings_butterfly');
    input.jump = true; input.jumpHeld = true;
    run(p, 6);
    input.jumpHeld = false;
    run(p, 2);
    expect(p.hero.root.position.y).toBeGreaterThan(2);   // a glide: a fall would have landed her in 1 s
    run(p, 8);
    expect(p.player.grounded).toBe(true);
    for (const w of ['wings_petals', null]) {
      const q = makeGame(w);
      input.jump = true; input.jumpHeld = true;
      expect(run(q, 3), String(w)).toBeLessThan(jumpTop + 0.05);
    }
  });

  it('her flight\'s clips: Hover up and hovering, Glide at half pace let go, Hover again near the ground, Idle landed', () => {
    const p = makeGame('wings_butterfly', 'fairy', [], ['Idle', 'Walk', 'Run', 'Jump', 'Hover', 'Glide']);
    input.jump = true; input.jumpHeld = true;
    run(p, 0.2);
    expect(p.hero.playing).toBe('Hover');
    run(p, 6);
    expect(p.hero.playing).toBe('Hover');
    input.jumpHeld = false;
    run(p, 0.5);
    expect(p.hero.playing).toBe('Glide');
    expect(p.hero.action('Glide')?.timeScale).toBe(GLIDE_PACE);
    for (let t = 0; t < 20 && p.hero.root.position.y >= LAND_UPRIGHT - 0.05; t += 1 / 60) p.player.move(1 / 60, true);
    run(p, 1 / 60);
    expect(p.player.grounded).toBe(false);
    expect(p.hero.playing).toBe('Hover');
    run(p, 8);
    expect(p.player.grounded).toBe(true);
    expect(p.hero.playing).toBe('Idle');
    // a jump with no wings plays Jump, and so does a rig without the flight's clips
    const q = makeGame(null, 'fairy', [], ['Idle', 'Walk', 'Run', 'Jump', 'Hover', 'Glide']);
    input.jump = true; input.jumpHeld = true;
    run(q, 0.2);
    expect(q.hero.playing).toBe('Jump');
    const r = makeGame('wings_butterfly');
    input.jump = true; input.jumpHeld = true;
    run(r, 1);
    expect(r.hero.playing).toBe('Jump');
  });

  it('the controls taken in the air: she comes down quickly', () => {
    const p = makeGame('wings_butterfly');
    input.jump = true; input.jumpHeld = true;
    run(p, 6);
    run(p, 1.6, false);
    expect(p.hero.root.position.y).toBeLessThan(1);
  });

  it('high in flight the world\'s buttons wait, a spot up there does not', () => {
    const p = makeGame('wings_butterfly');
    const ground: Spot = { pos: new THREE.Vector3(0, 0, 0), r: 3, label: 'talk', on: () => true, run: () => {} };
    const air: Spot = { pos: new THREE.Vector3(0, 5, 0), r: 3, label: 'place', on: () => true, run: () => {}, air: true };
    input.jump = true; input.jumpHeld = true;
    run(p, 6);
    p.player.prompt(true, [ground]);
    expect(act.at(-1)).toBeNull();
    p.player.prompt(true, [ground, air]);
    expect(act.at(-1)).toBe('place');
  });

  it('the cat\'s word of holding the button: asked at the first jump in wings that fly, never once told', () => {
    const p = makeGame('wings_butterfly');
    input.jump = true; run(p, 0.1);
    expect(p.later).toEqual(['fly_hint']);
    const q = makeGame('wings_butterfly', 'fairy', ['fly_hint']);
    input.jump = true; run(q, 0.1);
    expect(q.later).toEqual([]);
    const r = makeGame('wings_petals');
    input.jump = true; run(r, 0.1);
    expect(r.later).toEqual([]);
  });

  it('the button down: shown in the air in wings, hidden on the ground and while the controls are taken; held - quickly down', () => {
    const p = makeGame('wings_butterfly');
    p.player.prompt(true, []);
    expect(down.hidden).toBe(true);
    input.jump = true; input.jumpHeld = true;
    run(p, 6);
    p.player.prompt(true, []);
    expect(down.hidden).toBe(false);
    p.player.prompt(false, []);
    expect(down.hidden).toBe(true);
    input.jumpHeld = false; input.downHeld = true;
    run(p, 1);
    const dived = p.hero.root.position.y;
    expect(dived).toBeLessThan(OWN_CEILING - 1.5);     // a glide would have lost ~1 m
    run(p, 3);
    expect(p.player.grounded).toBe(true);
    p.player.prompt(true, []);
    expect(down.hidden).toBe(true);
    // the free petals: a jump is not a flight, no button down
    const q = makeGame('wings_petals');
    input.downHeld = false; input.jump = true; input.jumpHeld = true;
    run(q, 0.3); q.player.prompt(true, []);
    expect(down.hidden).toBe(true);
  });
});
