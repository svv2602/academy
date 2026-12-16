// @vitest-environment happy-dom
/** The frame of the forest's carrot (./carrot-play.ts): a card holds the rabbit's visit, walking away ends it. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../core/audio', () => ({ sfx: () => {} }));

import { CARROT_AT } from './carrot';
import { createCarrot } from './carrot-play';

function play() {
  const g = { hero: { root: { position: new THREE.Vector3(CARROT_AT.x + 1.5, 0, CARROT_AT.z) } }, camera: { position: new THREE.Vector3(CARROT_AT.x + 8, 5, CARROT_AT.z) },
    scene: new THREE.Scene(), sparks: { burst() {} }, busy: false };
  const carrot = createCarrot({ g: g as never, ground: () => 0, hidden: () => false }, { own() {} } as never);
  return { g, carrot: carrot.debug };
}

describe('the forest\'s carrot in the frame', () => {
  it('grows, brings the rabbit, is eaten and is empty again', () => {
    const { carrot } = play();
    expect(carrot.sow()).toBe(true);
    carrot.skip(7);
    expect(carrot.state()).toMatchObject({ stage: 2, rabbit: 'come' });
    carrot.skip(30);
    expect(carrot.state()).toMatchObject({ age: null, stage: null, rabbit: 'gone' });
  });

  it('waits while a card holds the game, and goes on after it', () => {
    const { g, carrot } = play();
    carrot.sow();
    carrot.skip(7);
    const before = carrot.state();
    g.busy = true;
    carrot.skip(60);
    expect(carrot.state()).toEqual(before);
    g.busy = false;
    carrot.skip(4);
    expect(carrot.state().rabbit).toBe('eat');
  });

  it('is empty once she is far away', () => {
    const { g, carrot } = play();
    carrot.sow();
    carrot.skip(7);
    g.hero.root.position.x += 40;
    carrot.skip(0.1);
    expect(carrot.state()).toMatchObject({ age: null, rabbit: 'gone', shown: false });
  });
});
