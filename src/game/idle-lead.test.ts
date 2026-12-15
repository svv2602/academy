import { describe, expect, it } from 'vitest';
import { IDLE_FIRST, IDLE_SECOND, fresh, idleStep } from './idle-lead';

const play = (s: ReturnType<typeof fresh>, seconds: number, calm = true, moved = false) => {
  const at: number[] = [];
  for (let t = 0.1; t <= seconds + 1e-9; t += 0.1) if (idleStep(s, 0.1, calm, moved)) at.push(Math.round(t * 10) / 10);
  return at;
};

describe('the nudge after a stand-still', () => {
  it('speaks at 20 s, again 40 s later, then stays silent until she moves', () => {
    const s = fresh();
    const at = play(s, 400);
    expect(at).toHaveLength(2);
    expect(at[0]).toBeCloseTo(IDLE_FIRST, 0);
    expect(at[1]).toBeCloseTo(IDLE_FIRST + IDLE_SECOND, 0);
  });

  it('a step starts it again; a card, a task or a scene stops the count', () => {
    const s = fresh();
    expect(play(s, 19)).toEqual([]);
    play(s, 1, true, true);                         // a step
    expect(play(s, 19)).toEqual([]);
    play(s, 30, false);                             // a screen that is not hers: nothing counts
    expect(play(s, 19)).toEqual([]);
    expect(play(s, 2)).toHaveLength(1);
  });

  it('after the two nudges a step brings both again', () => {
    const s = fresh();
    expect(play(s, 100)).toHaveLength(2);
    play(s, 0.1, true, true);
    expect(play(s, 100)).toHaveLength(2);
  });
});
