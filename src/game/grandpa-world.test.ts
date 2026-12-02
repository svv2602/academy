/**
 * Where Pip's grandpa stands in a world and where his airship comes down (./grandpa-world.ts, WORLD-28): beside Pip, on
 * his right and a little back, turned as he is; the airship behind them, out of the way to Pip.
 */
import { describe, expect, it } from 'vitest';
import { airshipPlace, grandpaPlace } from './grandpa-world';
import { PIP_PLACE as SEA } from '../worlds/sea/en-places';
import { PIP_PLACE as SWEET } from '../worlds/sweet/en-places';
import { PIP_PLACE as SKY } from '../worlds/sky/en-places';

const d = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('the grandpa beside Pip', () => {
  for (const [world, pip] of [['sea', SEA], ['sweet', SWEET], ['sky', SKY]] as const) {
    it(`${world}: on Pip's right, a step and a half off, turned as he is; the airship behind, clear of both`, () => {
      const gp = grandpaPlace(pip), ship = airshipPlace(pip);
      expect(d(gp, pip)).toBeGreaterThan(1.2);
      expect(d(gp, pip)).toBeLessThan(2);
      expect(gp.heading).toBe(pip.heading);
      // his right hand: the cross of his facing and the way to the grandpa points down
      const fx = Math.sin(pip.heading), fz = Math.cos(pip.heading), rx = gp.x - pip.x, rz = gp.z - pip.z;
      expect(fx * rz - fz * rx).toBeGreaterThan(0);
      // behind them: the airship is not in front of Pip, and 3 m off each
      expect(fx * (ship.x - pip.x) + fz * (ship.z - pip.z)).toBeLessThan(0);
      expect(d(ship, pip)).toBeGreaterThan(3);
      expect(d(ship, gp)).toBeGreaterThan(2);
    });
  }
});
