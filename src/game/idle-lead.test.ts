// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
vi.mock('../core/audio', () => ({ speaking: () => false }));
import { IDLE_FIRST, IDLE_SECOND, fresh, idleStep, idleWord, type IdleSight } from './idle-lead';
import { SPOKEN, STRINGS } from '../ui/strings';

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

describe('the word of the nudge (idleWord): what the sparkles lead to', () => {
  const sight = (o: Partial<IdleSight> = {}): IdleSight => ({ friends: true, friendLeft: false, final: true, partLeft: false, toEasel: false, byLead: false, arch: null, left: null, ...o });

  it('a friend with a step left: «run after the sparkles»', () => {
    expect(idleWord(sight({ friendLeft: true, final: false }))).toBe('go_next');
  });
  it('every friend done, no final: the treasure to put together; a part still in the world or the easel first - the sparkles alone', () => {
    expect(idleWord(sight({ final: false }))).toBe('left_before_final');
    expect(idleWord(sight({ final: false, partLeft: true }))).toBe('sparkles');
    expect(idleWord(sight({ final: false, toEasel: true }))).toBe('sparkles');
  });
  it('after the final: the picture left undone, to a piece or to the easel; the arch it woke; the Tree that calls', () => {
    expect(idleWord(sight({ arch: 'picture', byLead: true }))).toBe('explore_picture');
    expect(idleWord(sight({ arch: 'picture', toEasel: true }))).toBe('explore_picture');
    expect(idleWord(sight({ arch: 'woke', byLead: true }))).toBe('explore_woke');
    expect(idleWord(sight({ arch: 'tree', byLead: true, left: 'sky_tree_calls' }))).toBe('sky_tree_calls');
    expect(idleWord(sight({ arch: 'tree', byLead: true }))).toBe('sparkles');
    expect(idleWord(sight({ left: 'tree_calls' as never }))).toBe('tree_calls');
  });
  it('nothing she must do - an errand, a game of her own: silence', () => {
    expect(idleWord(sight())).toBeNull();
    expect(idleWord(sight({ arch: 'picture' }))).toBeNull();     // an errand in her hands: the sparkles lead to whom it is for
    expect(idleWord(sight({ arch: 'woke' }))).toBeNull();
    expect(idleWord(sight({ arch: 'tree' }))).toBeNull();
    expect(idleWord(sight({ friends: false }))).toBeNull();
  });
  it('the place knows better: the hub and the glade say their own word or stay silent', () => {
    expect(idleWord(sight({ own: 'go_next', arch: 'picture', byLead: true }))).toBe('go_next');
    expect(idleWord(sight({ own: null, friendLeft: true }))).toBeNull();
    // a game of a resident under way (the first world's queen, her hide-and-seek): the trail alone, never «go to the next friend»
    expect(idleWord(sight({ own: 'sparkles', friendLeft: true }))).toBe('sparkles');
  });
  it('every word is a line of the core, recorded', () => {
    for (const k of ['go_next', 'left_before_final', 'explore_picture', 'explore_woke']) {
      expect((STRINGS.uk as Record<string, string>)[k], k).toBeTruthy();
      expect((SPOKEN as Record<string, string>)[k], k).toBeTruthy();
    }
  });
});
