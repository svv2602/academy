import { describe, expect, it } from 'vitest';
import { defaultSave, homeworkOf, type Save, type SkillAnswer } from '../core/save';
import { LEVELS } from './skills';
import { STREAK_PIECES, STREAK_STEPS, adviceOf, easyForHer, homeworkDone, markHomework, piecesGiven, streakPiece } from './homework';
import { partsOf } from './gifts';
import { trainSkills } from './trainer';

const DAY = '2026-12-11', NEXT = '2026-12-12';
const answers = (oks: (0 | 1)[]): SkillAnswer[] => oks.map((ok) => ({ t: 'add', ok, d: DAY }));
/** A run of `days` days at the board ending on `day`. */
const run = (s: Save, days: number, day = DAY) => { s.train = { days, last: day, paid: 1 }; return s; };

describe('the cat\'s advice at the board (src/game/homework.ts)', () => {
  it('the weakest skill by its last answers; with none weak, the one played longest ago; kept for the day', () => {
    const s = defaultSave();
    const skills = trainSkills(s);
    expect(skills.length).toBeGreaterThan(2);
    // none known: the one played longest ago - none played, the first of the board
    expect(adviceOf(s, DAY)).toBe(skills[0]);
    // the next day: a weak one (60 %) and a weaker one (40 %) - the weaker
    s.answers = { add: answers([1, 1, 1, 0, 0]), sub: answers([1, 1, 0, 0, 0]), count: answers([1, 1, 1, 1, 1]) };
    expect(adviceOf(s, NEXT)).toBe('sub');
    // she plays it better the same day: the advice stays
    s.answers.sub = answers([1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
    expect(adviceOf(s, NEXT)).toBe('sub');
    // none weak: the one longest ago (count played last, add before it)
    const t = defaultSave();
    t.answers = { add: answers([1, 1, 1]), count: answers([1, 1, 1]) };
    t.recentSkills = ['add', 'count'];
    const far = adviceOf(t, DAY)!;
    expect(far).not.toBe('count');
    expect(far).not.toBe('add');
  });

  it('with none weak, counting is not advised once adding or taking away is well in hand (the customer 2026-12-16); another easy skill is passed over too', () => {
    const s = defaultSave();
    expect(adviceOf(s, DAY)).toBe('count');                   // a fresh save: the first of the board
    const t = defaultSave();
    t.skills.add = { ...t.skills.add!, level: LEVELS.add[1] };
    expect(easyForHer(t, 'count')).toBe(true);
    expect(adviceOf(t, DAY)).not.toBe('count');
    expect(adviceOf(t, DAY)).not.toBe('add');
    const u = defaultSave();
    u.skills.compare = { ...u.skills.compare!, level: LEVELS.compare[1] };
    expect(adviceOf(u, DAY)).not.toBe('compare');
    // every skill easy: the whole board again
    const v = defaultSave();
    for (const k of trainSkills(v)) v.skills[k] = { ...(v.skills[k] ?? { level: 1, streak: 0, tasks: 0, errors: 0 } as never), level: LEVELS[k][1] } as never;
    expect(trainSkills(v)).toContain(adviceOf(v, DAY)!);
  });

  it('a session of the advised skill to its end is the homework done, once a day; another skill is not', () => {
    const s = defaultSave();
    const skill = adviceOf(s, DAY)!;
    const other = trainSkills(s).find((k) => k !== skill)!;
    expect(markHomework(s, other, DAY)).toBe(false);
    expect(homeworkDone(s, DAY)).toBe(false);
    expect(markHomework(s, skill, DAY)).toBe(true);
    expect(homeworkDone(s, DAY)).toBe(true);
    expect(markHomework(s, skill, DAY)).toBe(false);
    expect(homeworkDone(s, NEXT)).toBe(false);
    expect(markHomework(s, skill, NEXT)).toBe(false);          // no advice of that day yet
  });
});

describe('the rare pieces of a run of days', () => {
  it('3, 5 and 7 days bring the window, the clock and the chandelier, one each, into the parts', () => {
    expect([...STREAK_STEPS]).toEqual([3, 5, 7]);
    expect([...STREAK_PIECES]).toEqual(['starwindow', 'clock', 'chandelier']);
    const s = defaultSave();
    expect(streakPiece(run(s, 2), DAY)).toBeNull();
    expect(streakPiece(run(s, 3), DAY)).toBe('starwindow');
    expect(partsOf(s).starwindow).toBe(1);
    expect(streakPiece(run(s, 4, NEXT), NEXT)).toBeNull();
    expect(streakPiece(run(s, 5, '2026-12-13'), '2026-12-13')).toBe('clock');
    expect(streakPiece(run(s, 7, '2026-12-15'), '2026-12-15')).toBe('chandelier');
    expect(piecesGiven(s)).toEqual(['starwindow', 'clock', 'chandelier']);
    expect(streakPiece(run(s, 20, '2026-12-28'), '2026-12-28')).toBeNull();
    expect(partsOf(s)).toMatchObject({ starwindow: 1, clock: 1, chandelier: 1 });
  });

  it('a broken run takes nothing back; the next run leads to the next piece', () => {
    const s = defaultSave();
    expect(streakPiece(run(s, 3), DAY)).toBe('starwindow');
    // the run broke: from one again; three days are not five
    expect(streakPiece(run(s, 3, '2026-12-20'), '2026-12-20')).toBeNull();
    expect(partsOf(s).starwindow).toBe(1);
    expect(streakPiece(run(s, 5, '2026-12-22'), '2026-12-22')).toBe('clock');
  });

  it('a long run met for the first time is paid one piece a day; a run of yesterday not played on today counts as is', () => {
    const s = defaultSave();
    expect(streakPiece(run(s, 9), DAY)).toBe('starwindow');
    expect(streakPiece(s, DAY)).toBeNull();
    expect(streakPiece(run(s, 10, NEXT), NEXT)).toBe('clock');
    // a run whose last day is long ago is no run (trainDays): nothing
    const t = defaultSave();
    t.train = { days: 9, last: '2026-12-01', paid: 1 };
    expect(streakPiece(t, DAY)).toBeNull();
  });
});

describe('the field homework of the save', () => {
  it('is read as it was written; a damaged part is dropped', () => {
    const ok = { advice: { day: DAY, skill: 'add' }, done: DAY, given: ['starwindow', 'clock'], givenDay: DAY };
    expect(homeworkOf(ok)).toEqual(ok);
    expect(homeworkOf({ advice: { day: 'x', skill: 'add' }, done: 5, given: ['clock', 'clock', 7, 'Bad!'], givenDay: null })).toEqual({ given: ['clock'] });
    expect(homeworkOf('broken')).toEqual({});
    expect(homeworkOf({ advice: { day: DAY, skill: 'ADD;' } })).toEqual({});
  });
});
