// @vitest-environment happy-dom
/**
 * The puffs under her feet (./supplyfx.ts, `potionWalk.onCloud`) are the potion's of clouds: a flight that carries her
 * over the ground - the flower's, the leaf's, the paper plane's (./star-flight-play.ts) - leaves none behind her. They
 * trailed after every flight, and one hid her from the camera on the way down (2026-12-23).
 */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Actor } from './actor';
import type { Game } from './context';
import { createPlayer } from './player';
import { ON_CLOUD, potionWalk } from './potion-anywhere';

vi.mock('../ui/ui', () => ({ el: { btnJump: { classList: { toggle: () => {} } } }, setAct: () => {} }));
vi.mock('../core/audio', () => ({ sfx: () => {} }));
vi.mock('./ripple', () => ({ createRipple: () => ({ play() {}, update() {} }) }));
vi.mock('../ui/welcome', () => ({ catTap: () => {} }));

function game(save: unknown) {
  const model = new THREE.Object3D(), root = new THREE.Group(); root.add(model);
  const hero = new Actor({ root, model, clips: new Map() });
  const cat = { root: new THREE.Object3D() };
  const g = { hero, cat, cam: { yaw: 0, focus: null }, camera: new THREE.PerspectiveCamera(), touch: false, started: () => true, paused: false, busy: false, auto: null,
    groundY: () => 0, ground: { resolve() {}, raycast: () => false }, scene: new THREE.Scene(), world: { id: 'w' }, save } as unknown as Game;
  return { g, hero, player: createPlayer(g) };
}
afterEach(() => { potionWalk.onCloud = false; });

describe('the puffs under her feet', () => {
  it('none while a flight carries her over the ground: she stood on it a moment ago, held by the flight now', () => {
    const { g, hero, player } = game({ stars: 0, pip: { told: ['cat_boost'] } });
    player.move(1 / 60, true);
    expect(player.grounded).toBe(true);
    g.busy = true;
    for (let i = 0; i < 30; i++) {
      hero.root.position.y = ON_CLOUD + 0.5 + i * 0.4;   // the flight sets her place after the player's move, every frame
      player.move(1 / 60, false);
      expect(potionWalk.onCloud, `frame ${i}`).toBe(false);
    }
  });
});
