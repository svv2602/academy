// @vitest-environment happy-dom
import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSave, type WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import { FLIGHT_S, LAND_S, LIFT_S, MARK, RING_AT, RING_OFF, STEER } from './star-flower';

const hidden = () => ({ classList: { add() {}, remove() {}, toggle() {}, contains: () => false } });
vi.mock('../../ui/ui', () => ({ el: { joy: hidden(), btnJump: hidden(), btnDown: hidden() }, bubble: () => {}, setAct: () => {}, showClose: () => {}, hideAnswers: () => {} }));
vi.mock('../../core/audio', () => ({ sfx: () => {} }));
const { createStarFlower } = await import('./star-flower-play');

function make(stars = 0) {
  const save = { ...defaultSave(), stars };
  const ws = { flags: {}, shards: [] } as unknown as WorldState;
  const hero = { root: new THREE.Group(), model: new THREE.Object3D(), heading: 0, play: vi.fn() };
  const added: number[] = [];
  const g = {
    scene: new THREE.Scene(), hero, cam: { yaw: 0 }, save, busy: false, auto: null, camOverride: null, camPitchMin: null,
    groundY: () => 0, ground: { block: vi.fn() }, sparks: { burst: vi.fn() }, speech: { line: vi.fn() }, above: () => new THREE.Vector3(), persist: vi.fn(), addStars: (n: number) => { added.push(n); save.stars += n; },
  } as unknown as Game;
  const own: (() => void)[] = [];
  const f = createStarFlower({ g, ws }, { own: (fn: () => void) => own.push(fn), on: (t: EventTarget, type: string, fn: EventListener, o?: boolean | AddEventListenerOptions) => { t.addEventListener(type, fn, o); return () => t.removeEventListener(type, fn, o); }, timeout: (fn: () => void) => { fn(); return () => {}; } } as never);
  const fly = (steer: (u: number) => number) => {
    f.debug.start();
    for (let i = 0; i < 60 * (LIFT_S + FLIGHT_S + LAND_S + 3) && f.debug.state().phase !== 'idle'; i++) {
      f.debug.steer(steer(f.debug.state().u));
      f.update(1 / 60);
    }
  };
  return { f, g, save, ws, added, fly, hero };
}

describe('the star flower flight', () => {
  beforeEach(() => { document.body.innerHTML = ''; });
  it('without steering she catches the rings that hang straight ahead and lands; the day\'s first flight is used', () => {
    const w = make(0);
    w.fly(() => 0);
    expect(w.f.debug.state().phase).toBe('idle');
    expect(w.added.length).toBe(RING_OFF.filter((r) => Math.abs(r) < 1.15).length);
    expect(w.g.busy).toBe(false);
    expect(w.ws.marks?.[MARK]?.v).toBe('flown');
    expect(w.hero.root.position.y).toBe(0);
    expect(w.save.stars).toBe(w.added.length);   // nothing was taken
    expect(w.g.camOverride).toBeNull();
  });
  it('steering to the next ring, as a child would, catches all nine', () => {
    const w = make(0);
    w.fly((u) => { const i = RING_AT.findIndex((r) => r + 0.004 >= u); return i < 0 ? 0 : RING_OFF[i] / STEER; });
    expect(w.added.length).toBe(RING_OFF.length);
  });
  it('a flight again the same day is free with no star at all: the rings ring, one star comes at the landing', () => {
    const w = make(0);
    w.fly(() => 0);
    w.save.stars = 0;
    w.added.length = 0;
    w.fly(() => 0);
    expect(w.added).toEqual([1]);
    expect(w.save.stars).toBe(1);
    expect(w.ws.marks?.[MARK]?.v).toBe('flown');
  });
  it('a landing asked for in the air is soft and keeps what was caught', () => {
    const w = make(0);
    w.f.debug.start();
    for (let i = 0; i < 60 * (LIFT_S + 6); i++) w.f.update(1 / 60);
    const got = w.added.length;
    w.f.debug.land();
    for (let i = 0; i < 60 * (LAND_S + 1); i++) w.f.update(1 / 60);
    expect(w.f.debug.state().phase).toBe('idle');
    expect(w.added.length).toBe(got);
    expect(w.hero.root.position.y).toBe(0);
    expect(w.g.busy).toBe(false);
  });
});
