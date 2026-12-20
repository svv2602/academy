// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { defaultSave } from '../core/save';
import { BUBBLE_FALL, CLOUD_SINK, CLOUD_UP, LIGHT_ANYWHERE, bubbleFall, createCloudWalk, dayPlay, dayPlaying, fireflyGoal, jumpScaleOf, walkFor, walkOf } from './potion-anywhere';
import { GRAVITY, tuning } from '../core/tuning';
import { jumpStep } from './player';

const withEffects = (e: Record<string, number>) => { const s = defaultSave(); s.effects = e; return s; };
const top = (scale: number) => { let y = 0, vy = tuning.jump * scale, best = 0; for (let i = 0; i < 400; i++) { [y, vy] = jumpStep(y, vy, 1 / 60); best = Math.max(best, y); } return best; };

describe('the potions act wherever drunk', () => {
  it('nothing acts without an effect; in the water only the fireflies', () => {
    expect(walkOf(defaultSave(), false)).toEqual({ light: false, bubbles: false, cloud: false, firefly: false });
    const s = withEffects({ light: 30, bubbles: 30, cloud: 30, firefly: 30 });
    expect(walkOf(s, false)).toEqual({ light: true, bubbles: true, cloud: true, firefly: true });
    expect(walkOf(s, true)).toEqual({ light: false, bubbles: false, cloud: false, firefly: true });
  });

  it('lightness: the jump twice as high anywhere; the cake keeps its higher one', () => {
    const w = walkOf(withEffects({ light: 10 }), false);
    expect(jumpScaleOf(w, 1)).toBe(LIGHT_ANYWHERE);
    expect(top(jumpScaleOf(w, 1)) / top(1)).toBeCloseTo(2, 1);
    expect(jumpScaleOf(w, 1.8)).toBe(1.8);
    expect(jumpScaleOf(walkOf(defaultSave(), false), 1)).toBe(1);
    expect(GRAVITY).toBeGreaterThan(0);
  });

  it('the bubble: the fall no faster than BUBBLE_FALL, the way up as ever', () => {
    const w = walkOf(withEffects({ bubbles: 10 }), false);
    expect(bubbleFall(w, -9)).toBe(-BUBBLE_FALL);
    expect(bubbleFall(w, 3)).toBe(3);
    expect(bubbleFall(walkOf(defaultSave(), false), -9)).toBe(-9);
  });

  it('the clouds: off a top she walks on at its height, they sink softly, the ground under them wins', () => {
    const c = createCloudWalk();
    expect(c.floor(true, 2, 2, 0.1)).toBe(2);          // on a roof 2 m up
    expect(c.floor(true, 0, 2, 0.1)).toBeCloseTo(2 - CLOUD_SINK * 0.1);   // stepped off: still up there
    let y = 2;
    for (let i = 0; i < 200; i++) y = c.floor(true, 0, y, 0.1);
    expect(y).toBe(0);                                 // sunk down to the ground at last
    expect(c.floor(false, 0, 5, 0.1)).toBe(0);         // the potion over: no clouds
    expect(c.level).toBeNull();
  });

  it('the clouds: a jump in the air puffs one, never higher than CLOUD_UP over the ground', () => {
    const c = createCloudWalk();
    c.floor(true, 0, 0, 0.1);
    expect(c.airJump(true, 3, 0)).toBe(true);
    expect(c.level).toBe(3);
    expect(c.floor(true, 0, 3.5, 0)).toBe(3);
    expect(c.airJump(true, CLOUD_UP + 1, 0)).toBe(false);
    expect(c.airJump(false, 1, 0)).toBe(false);
  });

  it('the fireflies fly to the nearest place, not the one she stands at', () => {
    const places = [{ x: 10, z: 0 }, { x: 4, z: 0 }, { x: 1, z: 0 }];
    expect(fireflyGoal({ x: 0, z: 0 }, places)).toBe(places[1]);
    expect(fireflyGoal({ x: 0, z: 0 }, [])).toBeNull();
  });

  it('a play of the day, a race, a task: no potion bends her jump or her fall (the fireflies stay)', () => {
    const s = withEffects({ light: 30, bubbles: 30, cloud: 30, firefly: 30 });
    const free = { swim: false, busy: false, race: false };
    expect(walkFor(s, free)).toEqual({ light: true, bubbles: true, cloud: true, firefly: true });
    const off = { light: false, bubbles: false, cloud: false, firefly: true };
    expect(walkFor(s, { ...free, race: true })).toEqual(off);      // the races with the cat and the dolphin
    expect(walkFor(s, { ...free, busy: true })).toEqual(off);      // a task, a scene, the plays held by a star's scene (the stork)
    for (const key of ['jelly', 'leap']) {
      dayPlay(key, true);
      expect(dayPlaying()).toBe(true);
      expect(walkFor(s, free)).toEqual(off);
      dayPlay(key, false);
    }
    expect(dayPlaying()).toBe(false);
    expect(walkFor(s, free).light).toBe(true);
  });
});
