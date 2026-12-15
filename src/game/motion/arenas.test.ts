import { describe, expect, it } from 'vitest';
import { LANE } from '../../core/tuning';
import { laneSpots, type LaneDef } from '../star-lanes';
import { toWorld, type Course } from './course';
import { COURSE as GATES } from '../../worlds/fairy/gates';
import { LANES as FAIRY } from '../../worlds/fairy/lanes';
import { HOP_COURSE } from '../../worlds/forest/hop';
import { LANES as FOREST } from '../../worlds/forest/lanes';
import { RINGS_COURSE } from '../../worlds/sea/rings';
import { LANES as SEA } from '../../worlds/sea/lanes';
import { SLIDE_COURSE } from '../../worlds/sweet/slide';
import { LANES as SWEET } from '../../worlds/sweet/lanes';
import { RIDE_COURSE } from '../../worlds/sky/ride';
import { LANES as SKY } from '../../worlds/sky/lanes';
import { STORK_COURSE } from '../../worlds/reserve/stork';
import { LANES as RESERVE } from '../../worlds/reserve/lanes';

/** m: a star of a lane keeps this far from the strip a motion game is played on. */
const CLEAR = 2;

/** The nearest a star of the lanes comes to the strip of the course (across ± bound, from the back bound to the front one). */
function nearest(c: Course, lanes: readonly LaneDef[]): number {
  const pts: { x: number; z: number }[] = [];
  for (let a = -c.boundA; a <= c.boundA + 1e-6; a += 1) for (let d = c.backD; d <= c.fwdD + 1e-6; d += 1) pts.push(toWorld(c, { a, d }));
  let best = Infinity;
  for (const l of lanes) for (const s of laneSpots(l.points, LANE.stepM)) for (const p of pts) best = Math.min(best, Math.hypot(s.x - p.x, s.z - p.z));
  return best;
}

describe('the lanes of the yellow stars keep out of the arenas of the motion games', () => {
  const cases: [string, Course, readonly LaneDef[]][] = [
    ['fairy gates', GATES, FAIRY], ['forest hop', HOP_COURSE, FOREST], ['sea rings', RINGS_COURSE, SEA],
    ['sweet slide', SLIDE_COURSE, SWEET], ['sky ride', RIDE_COURSE, SKY], ['reserve stork', STORK_COURSE, RESERVE],
  ];
  for (const [name, course, lanes] of cases) it(name, () => { expect(nearest(course, lanes)).toBeGreaterThan(CLEAR); });
});
