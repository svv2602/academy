// @vitest-environment happy-dom
// The words of an event that wait for a quiet moment (VOICE-17, src/core/voice.ts `sayLater`, `tickLater`): when a line
// starts at once and when it waits, the order, how many may wait, how long, what a task, a scene and a world left do to
// them - and that a waiting line is never among the ones the planner turned away. The audio is a stand-in: a line
// "sounds" from `say` to `stopVoice`.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CLIPS from './clips.json';
import type { SpokenKey } from '../ui/strings';
import {
  LATER_LIFE, LATER_MAX, LATER_QUIET, beginTask, clearLater, dropped, endTask, laterLog, say, sayLater, speaking, stopVoice,
  tickLater, waitingLines,
} from './voice';

const [LINE] = CLIPS as SpokenKey[];
class FakeAudio {
  volume = 1; onplaying: (() => void) | null = null; onended: (() => void) | null = null; onerror: (() => void) | null = null;
  constructor(public src: string) {}
  play(): Promise<void> { return Promise.resolve(); }
  pause() {}
  addEventListener() {}
}

/** A line of the test: `log` gets "start <id>" when it starts and "then <id> <said>" when its end is known. */
const log: string[] = [];
const later = (id: string, life?: number) => sayLater({ id, life, start: () => { log.push(`start ${id}`); }, then: (said) => { log.push(`then ${id} ${said}`); } });
/** `s` s of game time in frames of 0.1 s, the heroine free or not. */
const frames = (s: number, free = true) => { for (let i = 0; i < Math.round(s * 10); i++) tickLater(0.1, free); };
/** A quiet that has lasted: the state a game is in most of the time. */
const settle = () => frames(LATER_QUIET + 0.1);
const reset = () => { for (const k of Object.keys(laterLog) as (keyof typeof laterLog)[]) laterLog[k].length = 0; log.length = 0; dropped.length = 0; };

beforeEach(() => {
  vi.stubGlobal('Audio', FakeAudio);
  stopVoice(); endTask(); clearLater(); tickLater(0, false); reset();
});
afterEach(() => { stopVoice(); endTask(); clearLater(); vi.unstubAllGlobals(); });

describe('the numbers of the queue', () => {
  it('three lines may wait, twenty seconds each, and the quiet lasts 0.4 s before one starts', () => {
    expect([LATER_MAX, LATER_LIFE, LATER_QUIET]).toEqual([3, 20, 0.4]);
  });
});

describe('a word of an event in a quiet moment', () => {
  it('starts at once when the quiet has lasted and nothing waits: where no line sounded nothing changes', () => {
    settle();
    later('first_find');
    expect(log).toEqual(['then first_find true', 'start first_find']);
    expect([waitingLines(), laterLog.waited, laterLog.said]).toEqual([[], [], []]);
  });

  it('waits when the quiet has only just begun (a line ended this very frame), and starts once it has lasted', () => {
    tickLater(0.1, true);
    later('first_find');
    expect([log, waitingLines()]).toEqual([[], ['first_find']]);
    frames(LATER_QUIET - 0.2);
    expect(log).toEqual([]);
    frames(0.2);
    expect(log).toEqual(['then first_find true', 'start first_find']);
    expect([laterLog.waited, laterLog.said, waitingLines()]).toEqual([['first_find'], ['first_find'], []]);
  });
});

describe('a word of an event while another line sounds', () => {
  it('is neither said nor turned away: it waits, and starts after the line has ended and the quiet has lasted', () => {
    settle();
    void say(LINE, 'a line of a talk', 'story');
    expect(speaking()).toBe(true);
    later('first_find');
    frames(3);
    expect([log, waitingLines(), dropped]).toEqual([[], ['first_find'], []]);
    stopVoice();
    frames(LATER_QUIET - 0.1);
    expect(log).toEqual([]);
    frames(0.2);
    expect(log).toEqual(['then first_find true', 'start first_find']);
    expect(dropped).toEqual([]);
  });

  it('does not slip in between two lines of a talk: the heroine is not free there, however silent it is', () => {
    settle();
    tickLater(0.1, false);   // a talk begins: the controls are taken
    later('first_find');
    frames(5, false);
    expect([log, waitingLines()]).toEqual([[], ['first_find']]);
    frames(LATER_QUIET + 0.1, true);
    expect(log).toEqual(['then first_find true', 'start first_find']);
  });

  it('waits while a task is open (only the task\'s own lines pass then) and starts after it', () => {
    settle();
    beginTask();
    later('first_find');
    frames(4);
    expect([log, waitingLines()]).toEqual([[], ['first_find']]);
    endTask();
    frames(LATER_QUIET + 0.1);
    expect(log).toEqual(['then first_find true', 'start first_find']);
  });
});

describe('the order and the room of the queue', () => {
  it('the lines start in the order they came, one a quiet moment: the next after the quiet that follows the first', () => {
    tickLater(0.1, false);
    later('a'); later('b');
    expect(waitingLines()).toEqual(['a', 'b']);
    while (!log.length) tickLater(0.1, true);
    expect(log).toEqual(['then a true', 'start a']);
    // "a" is being said: the game's line would sound here; in the test the quiet simply begins anew
    frames(LATER_QUIET - 0.2);
    expect(log).toHaveLength(2);
    frames(0.3);
    expect(log).toEqual(['then a true', 'start a', 'then b true', 'start b']);
  });

  it('a line of the same id is not put in twice', () => {
    tickLater(0.1, false);
    later('a'); later('a');
    expect([waitingLines(), laterLog.waited]).toEqual([['a'], ['a']]);
  });

  it('a fourth line takes the place of the oldest, which is then never said', () => {
    tickLater(0.1, false);
    for (const id of ['a', 'b', 'c', 'd']) later(id);
    expect(waitingLines()).toEqual(['b', 'c', 'd']);
    expect([log, laterLog.crowded, laterLog.expired]).toEqual([['then a false'], ['a'], []]);
  });
});

describe('the life of a waiting line', () => {
  it('a line that waited its whole life is dropped as never said: not started, not among the turned away', () => {
    tickLater(0.1, false);
    later('first_find');
    frames(LATER_LIFE - 0.5, false);
    expect(waitingLines()).toEqual(['first_find']);
    frames(0.6, false);
    expect([waitingLines(), log, laterLog.expired, dropped]).toEqual([[], ['then first_find false'], ['first_find'], []]);
    // the quiet that comes after says nothing
    frames(2);
    expect(log).toEqual(['then first_find false']);
  });

  it('a line may ask for a shorter life (the glowing path of the maze: seconds later it is about nothing)', () => {
    tickLater(0.1, false);
    later('glow', 6); later('first_find');
    frames(6.1, false);
    expect([waitingLines(), laterLog.expired]).toEqual([['first_find'], ['glow']]);
  });

  it('its life runs in the time of the game only: frames with no time (a hidden page, a still frame) take nothing', () => {
    tickLater(0.1, false);
    later('first_find');
    for (let i = 0; i < 1000; i++) tickLater(0, false);
    expect(waitingLines()).toEqual(['first_find']);
  });
});

describe('the world left', () => {
  it('what still waits is never said, and the next world starts with an empty queue and no quiet counted', () => {
    tickLater(0.1, false);
    later('a'); later('b');
    clearLater();
    expect([waitingLines(), log, laterLog.cleared]).toEqual([[], ['then a false', 'then b false'], ['a', 'b']]);
    frames(2);
    expect(log).toHaveLength(2);
    // a line of the new world, in its quiet: at once
    later('c');
    expect(log.slice(2)).toEqual(['then c true', 'start c']);
  });
});
