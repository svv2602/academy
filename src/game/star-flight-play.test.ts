// @vitest-environment happy-dom
/**
 * A flight through rings (./star-flight-play.ts): the first of a day pays a star a ring, a flight again one star at the
 * landing (two more with a record of its own), and the «+N ⭐» says what the counter truly grew by - never two on the
 * screen, none left once the world is gone.
 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../core/audio', () => ({ sfx: () => {}, speaking: () => false }));
vi.mock('../ui/ui', () => ({ el: { joy: document.createElement('div'), btnJump: document.createElement('div'), btnDown: document.createElement('div') }, hideAnswers: () => {}, bubble: () => {}, setAct: () => {}, showClose: () => {} }));
vi.mock('../ui/record-caption', () => ({ showRecordCaption: () => {} }));

import { createStarFlight } from './star-flight-play';

const gains = () => [...document.body.children].filter((e) => e.textContent?.includes('⭐'));

/** A flight of three rings on a straight path, all on her way. */
function flying(record?: 'flower') {
  const owned: (() => void)[] = [], added: number[] = [];
  // the clock of the gain's own fading stands still: two flights inside one gain's 2.4 s
  const scope = { own: (f: () => void) => owned.push(f), on: () => () => {}, timeout: () => {} };
  const hero = { root: new THREE.Group(), model: new THREE.Group(), heading: 0, play: () => {} };
  const g = { hero, scene: new THREE.Scene(), save: { stars: 0, records: {} as Record<string, number> }, cam: { yaw: 0, target: new THREE.Vector3() }, busy: false,
    persist: () => {}, groundY: () => 0, sparks: { burst: () => {} }, speech: { line: async () => {} }, above: () => new THREE.Vector3(),
    addStars: (n: number) => { added.push(n); g.save.stars += n; } };
  const at = { x: 0, y: 2, z: 0, heading: 0 }, us = [0.3, 0.5, 0.7];
  const path = { arcAt: () => ({ ...at, rx: 1, rz: 0 }), placeOf: () => at, rings: () => us.map((u) => ({ ...at, u })) };
  const flight = createStarFlight({ g: g as never, ws: {} as never }, scope as never,
    { mark: 'fly', path, ringAt: us, ringOff: [0, 0, 0], at: new THREE.Vector3(), r: 2, label: 'act_talk' as never, record });
  const fly = () => {
    added.length = 0;
    const before = g.save.stars;
    flight.debug.start();
    for (let i = 0; i < 2000 && flight.debug.state().phase !== 'idle'; i++) flight.update(0.05);
    return { grew: g.save.stars - before, added: [...added], said: gains().map((e) => e.textContent) };
  };
  return { g, flight, fly, end: () => { for (const f of owned) f(); } };
}

describe('the stars of a flight', () => {
  it('a star a ring the first time of a day, one star for a flight again; the gain says it, one at a time', () => {
    const t = flying();
    expect(t.fly()).toEqual({ grew: 3, added: [1, 1, 1], said: ['+3 ⭐'] });
    expect(t.fly()).toEqual({ grew: 1, added: [1], said: ['+1 ⭐'] });
    expect(t.fly()).toEqual({ grew: 1, added: [1], said: ['+1 ⭐'] });
    t.end();
    expect(gains()).toEqual([]);
  });

  it('a flight again that beats her record pays the record\'s two stars too, and says the whole', () => {
    const t = flying('flower');
    expect(t.fly().grew).toBeGreaterThanOrEqual(3);
    t.g.save.records = { flower: 1 };
    expect(t.fly()).toMatchObject({ grew: 3, added: [1, 2], said: ['+3 ⭐'] });
    t.end();
  });

  it('is free with no star at all', () => {
    const t = flying();
    t.fly();
    t.g.save.stars = 0;
    expect(t.fly().grew).toBe(1);
    t.end();
  });
});
