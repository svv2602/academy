// @vitest-environment happy-dom
// The words of an event that wait for a quiet moment (VOICE-17, src/core/voice.ts `sayLater`, `tickLater`): when a line
// starts at once and when it waits, the order, how many may wait, how long, what a task, a scene and a world left do to
// them - and that a waiting line is never among the ones the planner turned away. The audio is a stand-in: a line
// "sounds" from `say` to `stopVoice`.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CLIPS from './clips.json';
import type { SpokenKey } from '../ui/strings';
import {
  LATER_LIFE, LATER_MAX, LATER_QUIET, beginTask, clearLater, dropped, endTask, keepLine, laterLog, letLine, say, sayLater, speaking, stopVoice,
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
const later = (id: string, life?: number, still?: () => boolean) => sayLater({ id, life, still, start: () => { log.push(`start ${id}`); }, then: (said) => { log.push(`then ${id} ${said}`); } });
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
  it('three words of moments may wait, twenty seconds each, and the quiet lasts 0.4 s before one starts', () => {
    expect([LATER_MAX, LATER_LIFE, LATER_QUIET]).toEqual([3, 20, 0.4]);
  });
});

describe('a word of an event in a quiet moment', () => {
  it('starts at once when the quiet has lasted and nothing waits: where no line sounded nothing changes', () => {
    settle();
    later('first_find');
    expect(log).toEqual(['then first_find true', 'start first_find']);
    // the walkthrough asks whether a word was said: one said at once is told of too, apart from those that waited
    expect([waitingLines(), laterLog.waited, laterLog.said, laterLog.atOnce]).toEqual([[], [], [], ['first_find']]);
  });

  it('waits when the quiet has only just begun (a line ended this very frame), and starts once it has lasted', () => {
    tickLater(0.1, true);
    later('first_find');
    expect([log, waitingLines()]).toEqual([[], ['first_find']]);
    frames(LATER_QUIET - 0.2);
    expect(log).toEqual([]);
    frames(0.2);
    expect(log).toEqual(['then first_find true', 'start first_find']);
    expect([laterLog.waited, laterLog.said, laterLog.atOnce, waitingLines()]).toEqual([['first_find'], ['first_find'], [], []]);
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

describe('a word of something that lasts (a place she stands at): `still`', () => {
  it('waits longer than any word of a moment while it is still true - through a task solved at the place - and is said after', () => {
    let around = true;
    settle();
    beginTask();
    later('place', Infinity, () => around);
    frames(LATER_LIFE * 3);
    expect([waitingLines(), log, laterLog.expired]).toEqual([['place'], [], []]);
    endTask();
    frames(LATER_QUIET + 0.1);
    expect(log).toEqual(['then place true', 'start place']);
    expect([laterLog.said, laterLog.stale]).toEqual([['place'], []]);
  });

  it('leaves the queue the frame it is no longer true: never said, neither expired nor turned away, and its place is free', () => {
    let around = true;
    tickLater(0.1, false);
    later('place', Infinity, () => around); later('first_find');
    frames(2, false);
    around = false;
    tickLater(0.1, false);
    expect([waitingLines(), log, laterLog.stale, laterLog.expired, dropped]).toEqual([['first_find'], ['then place false'], ['place'], [], []]);
    // true anew: its owner asks again, and it is a new line of the queue
    around = true;
    later('place', Infinity, () => around);
    expect(waitingLines()).toEqual(['first_find', 'place']);
  });

  it('is not said in the very quiet moment its subject ended in: the next line of the queue starts instead', () => {
    let around = true;
    tickLater(0.1, false);
    later('place', Infinity, () => around); later('first_find');
    around = false;
    frames(LATER_QUIET + 0.1);
    expect(log).toEqual(['then place false', 'then first_find true', 'start first_find']);
  });

  it('takes no place of the three: with three words of moments waiting it waits too, and nothing is crowded out', () => {
    tickLater(0.1, false);
    for (const id of ['a', 'b', 'c']) later(id);
    later('place', Infinity, () => true);
    expect([waitingLines(), laterLog.crowded, log]).toEqual([['a', 'b', 'c', 'place'], [], []]);
  });

  it('is never crowded out: a fourth word of a moment takes the place of the oldest word of a moment, not its', () => {
    tickLater(0.1, false);
    later('place', Infinity, () => true);
    for (const id of ['a', 'b', 'c', 'd']) later(id);
    expect([waitingLines(), laterLog.crowded, log]).toEqual([['place', 'b', 'c', 'd'], ['a'], ['then a false']]);
    // and it is said in its turn, by the order they came in
    while (!log.includes('start place')) tickLater(0.1, true);
    expect(log).toEqual(['then a false', 'then place true', 'start place']);
  });

  it('a word with no life but no `still` (the arch that woke: never asked for again) is a word of a moment in the room', () => {
    tickLater(0.1, false);
    later('wake', Infinity);
    for (const id of ['a', 'b']) later(id);
    frames(LATER_LIFE * 2, false);                      // the two words of moments waited their lives; it did not
    expect([waitingLines(), laterLog.expired]).toEqual([['wake'], ['b', 'a']]);
    for (const id of ['c', 'd', 'e']) later(id);
    expect([waitingLines(), laterLog.crowded]).toEqual([['c', 'd', 'e'], ['wake']]);
  });

  it('with a life of its own it still expires like any other line', () => {
    tickLater(0.1, false);
    later('place', 6, () => true);
    frames(6.1, false);
    expect([laterLog.expired, laterLog.stale]).toEqual([['place'], []]);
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

describe('a line the walkthrough keeps (keepLine)', () => {
  /** The clip that plays now ends, as the browser would tell it. */
  let clips: FakeAudio[] = [];
  beforeEach(() => {
    clips = [];
    vi.stubGlobal('Audio', class extends FakeAudio { constructor(src: string) { super(src); clips.push(this); } });
    vi.useFakeTimers();
  });
  afterEach(() => { letLine(); vi.useRealTimers(); });

  it('outlasts its clip and its safety timer, a word waits behind it, and it ends when let go', () => {
    settle();
    void say(LINE, 'a line of a talk', 'story');
    expect(keepLine()).toBe(true);
    later('first_find');
    clips[0].onended?.();
    vi.advanceTimersByTime(60_000);
    frames(3);
    expect([speaking(), waitingLines()]).toEqual([true, ['first_find']]);
    letLine();
    expect(speaking()).toBe(false);
    frames(LATER_QUIET + 0.1);
    expect(log).toEqual(['then first_find true', 'start first_find']);
  });

  it('let go before its end it sounds on to its end', () => {
    void say(LINE, 'a line of a talk', 'story');
    keepLine();
    letLine();
    expect(speaking()).toBe(true);
    clips[0].onended?.();
    expect(speaking()).toBe(false);
  });

  it('is still taken away by stopVoice, and there is nothing to keep in silence', async () => {
    const line = say(LINE, 'a line of a talk', 'story');
    keepLine();
    stopVoice();
    await line;
    expect([speaking(), keepLine()]).toEqual([false, false]);
  });
});
