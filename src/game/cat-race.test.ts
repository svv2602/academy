import { describe, expect, it } from 'vitest';
import { defaultSave } from '../core/save';
import { BOOST } from '../core/tuning';
import { createBoost } from './boost';
import { CAT_RACE, createRun, offWay, raceAsks, raceReward, type RaceEvent, type XZ } from './cat-race';

const WAY: XZ[] = [{ x: 0, z: 0 }, { x: 60, z: 0 }];
const LIGHTS: XZ[] = [1, 2, 3, 4, 5, 6].map((i) => ({ x: i * 7, z: 0 }));

/** A run played: she goes along x at `her` m/s, the cat follows as its mood says. */
function play(her: (t: number, events: readonly RaceEvent[]) => number, seconds = 60) {
  const run = createRun(LIGHTS, WAY), she = { x: 0, z: 0 }, cat = { x: -0.9, z: 0 }, events: RaceEvent[] = [], moved: number[] = [];
  const dt = 0.05;
  for (let t = 0; t < seconds && run.phase !== 'over'; t += dt) {
    she.x += her(t, events) * dt;
    if (run.phase === 'run') cat.x += Math.sign(she.x - cat.x) * Math.min(CAT_RACE.speed * dt, Math.abs(she.x - cat.x));
    const before = she.x;
    events.push(...run.step(dt, she, cat, false));
    moved.push(she.x - before);
  }
  return { run, events, moved, cat };
}

describe('the catch-up with the cat', () => {
  it('the cat is faster than her run and slower than her boosted run', () => {
    expect(CAT_RACE.speed).toBeGreaterThan(5.4);
    expect(CAT_RACE.speed).toBeLessThan(5.4 * BOOST.speed);
  });

  it('boosted she runs through the six lights, the cat never touching her, and calls after her once', () => {
    const { run, events } = play(() => 5.4 * BOOST.speed);
    expect(events.filter((e) => e === 'light')).toHaveLength(6);
    expect(events.filter((e) => e === 'catch')).toHaveLength(0);
    expect(events.filter((e) => e === 'far')).toHaveLength(1);
    expect(events).toContain('finish');
    expect(run.phase).toBe('over');
  });

  it('slow she is caught, again and again, and still finishes: nothing is lost and she is not moved', () => {
    const { events, moved } = play(() => 2);
    expect(events.filter((e) => e === 'catch').length).toBeGreaterThanOrEqual(2);
    expect(events.filter((e) => e === 'light')).toHaveLength(6);
    expect(events).toContain('finish');
    expect(moved.every((m) => m === 0)).toBe(true);
  });

  it('standing she is never touched: the cat sits and looks on until she is some way off', () => {
    const { events, cat } = play(() => 0, 20);
    expect(events).toEqual([]);
    expect(cat.x).toBe(-0.9);
  });

  it('touched and standing, the cat says it once and waits', () => {
    const { events } = play((_, so) => (so.includes('catch') ? 0 : 2), 30);
    expect(events.filter((e) => e === 'catch')).toHaveLength(1);
  });

  it('standing still loses nothing: no timer ends the run', () => {
    const { run, events } = play((t) => (t < 100 ? 0 : 5), 90);
    expect(run.phase).not.toBe('over');
    expect(events).not.toContain('quit');
    expect(run.light).toBe(0);
  });

  it('a task or a talk, or going far off the way, ends it quietly', () => {
    const a = createRun(LIGHTS, WAY);
    expect(a.step(0.1, { x: 0, z: 0 }, { x: 0, z: 1 }, true)).toEqual(['quit']);
    expect(a.phase).toBe('over');
    const b = createRun(LIGHTS, WAY);
    expect(b.step(0.1, { x: 3, z: CAT_RACE.leaveM + 0.1 }, { x: 0, z: 0 }, false)).toEqual(['quit']);
    expect(offWay(WAY, { x: 30, z: 4 })).toBeCloseTo(4);
  });

  it('the boost costs nothing while the run lasts, with no star too, and costs again after it', () => {
    const s = defaultSave(); s.stars = 0;
    const b = createBoost();
    expect(b.step(10, true, s, () => {}, true)).toBe(true);
    expect(b.step(0.1, true, s, () => {}, false)).toBe(false);
    s.stars = 2;
    expect(b.step(0.1, true, s, () => {})).toBe(true);
    expect(s.stars).toBe(1);
  });

  it('three stars the first run of a day, none the second, none when the clock is turned back', () => {
    const s = defaultSave();
    expect(raceReward(s, '2026-12-16')).toBe(3);
    expect(raceReward(s, '2026-12-16')).toBe(0);
    expect(raceReward(s, '2026-12-15')).toBe(0);
    expect(raceReward(s, '2026-12-17')).toBe(3);
  });

  it('the cat asks by itself only until she has played it, once a day, and not before a first request is done', () => {
    const s = defaultSave();
    expect(raceAsks(s, '2026-12-16', false)).toBe(false);
    expect(raceAsks(s, '2026-12-16', true)).toBe(true);
    s.catRace = { asked: '2026-12-16' };
    expect(raceAsks(s, '2026-12-16', true)).toBe(false);
    expect(raceAsks(s, '2026-12-17', true)).toBe(true);
    raceReward(s, '2026-12-17');
    expect(raceAsks(s, '2026-12-18', true)).toBe(false);
  });
});
