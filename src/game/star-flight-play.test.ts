// @vitest-environment happy-dom
/** The «+N ⭐» of a flight (./star-flight-play.ts): never two on the screen, none left once the world is gone. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../core/audio', () => ({ sfx: () => {} }));
vi.mock('../ui/ui', () => ({ el: { joy: document.createElement('div'), btnJump: document.createElement('div'), btnDown: document.createElement('div') }, hideAnswers: () => {}, setAct: () => {}, showClose: () => {} }));

import { createStarFlight } from './star-flight-play';

const gains = () => [...document.body.children].filter((e) => e.textContent?.includes('⭐'));

describe('the stars a flight says it brought', () => {
  it('takes the one before away, and the last with the world', () => {
    const owned: (() => void)[] = [];
    // the clock of the gain's own fading stands still: two flights inside one gain's 2.4 s
    const scope = { own: (f: () => void) => owned.push(f), on: () => () => {}, timeout: () => {} };
    const hero = { root: new THREE.Group(), model: new THREE.Group(), heading: 0, play: () => {} };
    const g = { hero, scene: new THREE.Scene(), save: { stars: 10 }, cam: { yaw: 0, target: new THREE.Vector3() }, busy: false,
      persist: () => {}, groundY: () => 0, addStars: () => {} };
    const at = { x: 0, y: 2, z: 0, heading: 0 };
    const path = { arcAt: () => ({ ...at, rx: 1, rz: 0 }), placeOf: () => at, rings: () => [{ ...at, u: 0.5 }] };
    const flight = createStarFlight({ g: g as never, ws: {} as never }, scope as never,
      { mark: 'fly', path, ringAt: [0.5], ringOff: [0], at: new THREE.Vector3(), r: 2, labels: ['act_talk', 'act_talk', 'act_talk'] as never });
    for (let n = 0; n < 2; n++) {
      flight.debug.start();
      for (let i = 0; i < 2000 && flight.debug.state().phase !== 'idle'; i++) flight.update(0.05);
      expect(gains().map((e) => e.textContent)).toEqual(['+1 ⭐']);
    }
    for (const f of owned) f();
    expect(gains()).toEqual([]);
  });
});
