// @vitest-environment happy-dom
/**
 * The planner of the panel tasks (src/game/planner.ts):
 * - LEARN-11 (R17, R18): the examples with mistakes of addition, take away and the composition of a number are kept,
 *   come back no earlier than after two other tasks and until solved cleanly twice; the save stays under 20 KB after
 *   500 tasks;
 * - LEARN-13 (R19, R20): 1000 pairs of neighbouring tasks of every type and level, none the same task twice in a row;
 *   no 1 + 1 and no 1 - 1 from level 2;
 * - LEARN-16 (R23, R24): replaying a finished chain plays the step of the skill with the lowest share of clean solves;
 * - PLAY-15 (R27): the parents' section lists the five hardest examples, in numbers;
 * - Season 2, step 2, part I (layout §4; R03, R09, R10, R33): the subject of every task solved is noted in the ring; a
 *   replay takes the subject first, then the weakest skill; the first pass of a chain plays as before.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRng } from '../core/rng';
import { mulberry32, randInt } from '../core/util';
import { HARD_MAX, defaultSave, loadSave, storeSave, worldState, type Save } from '../core/save';
import type { Spoken } from '../core/audio';
import { LEVELS, levelFor, recordTask, type SkillId } from './skills';
import { CLEAN, GAP, WEAK_ANSWERS, WEAK_KNOWN, WEAK_SHARE, createPlanner, exampleText, hardest, recentShare, replayStep, sameness, weakest } from './planner';
import { generate, isSkillStep, typeOf, type SkillStep, type TaskSpec } from './tasks/index';
import { SUBJECT_OF, newSubjectKinds } from '../s2/subjects';
import { RECENT_KEPT, SUBJECTS, type Subject } from '../s2/types';
import type { TaskType } from './tasks/types';
import { SKILL, cheatTask, type TaskHooks } from './taskviews/panel';
import { checkAuto } from './cat-check';

const TYPES = Object.keys(SKILL) as TaskType[];
/** The first pass of five chains with one seed, taken on the code before part I (see "the first pass of a chain is not touched"). */
const FIRST_FOUR = ['1 count:6', '1 compare:4,2:more', '1 pattern:AB:🔴,🟣,🔴,🟣,🔴', '1 add:4+1'];
const PRINT_A = '5ec4d4be', PRINT_B = '63e82176';
/** The levels a type is played on: those of its skill (the composition of a number: 3 to 5). */
const levelsOf = (type: TaskType) => { const [min, max] = LEVELS[SKILL[type]]; return Array.from({ length: max - min + 1 }, (_, i) => min + i); };
const clean = { solved: true, wrong: 0 };
const mistakes = (wrong: number) => ({ solved: true, wrong });
const closed = { solved: false, wrong: 0 };

function planner(seed = 1, save: Save = defaultSave()) {
  const p = createPlanner(save), rng = mulberry32(seed);
  /** The next task of `type`, ended as `res`; returns its key (sameness). */
  const play = (type: TaskType, res = clean, level = 2) => { const s = p.next(type, level, rng); p.done(s, res); return sameness(s); };
  return { p, save, rng, play };
}

describe('the same task (LEARN-13): the numbers or the things', () => {
  it('a task of numbers is its numbers, whatever things are drawn: the key of the example', () => {
    const rng = mulberry32(3);
    const { p } = planner();
    const s = p.next('add', 5, rng) as Extract<TaskSpec, { type: 'add' }>;
    expect(sameness(s)).toBe(`add:${s.body.a}+${s.body.b}`);
    expect(sameness({ ...s, body: { ...s.body, thing: s.body.thing === '🌸' ? '⭐' : '🌸', tilt: s.body.tilt.map(() => 0) } })).toBe(sameness(s));
  });

  it('the examples read in numbers: 8 + 5, 13 − 6, 3 + ? = 7', () => {
    expect(['add:8+5', 'sub:13-6', 'missing:3+?=7'].map(exampleText)).toEqual(['8 + 5', '13 − 6', '3 + ? = 7']);
  });
});

describe('examples with mistakes come back (LEARN-11, R17, R18)', () => {
  it.each([['add', 'add'], ['add', 'count'], ['sub', 'compare']] as const)('a mistake keeps the example; it comes back after exactly two other tasks (%s, %s)', (one, two) => {
    const { p, save, rng } = planner(7);
    const first = p.next('add', 2, rng), k = sameness(first);
    p.done(first, mistakes(2));
    expect(save.hard.list).toEqual([{ k, l: 2, e: 2, c: 0, at: 0 }]);
    const s1 = p.next(one, 2, rng);
    p.done(s1, clean);
    const s2 = p.next(two, 2, rng);
    p.done(s2, clean);
    expect([sameness(s1), sameness(s2)]).not.toContain(k);
    const back = p.next('add', 2, rng);
    expect(sameness(back)).toBe(k);
    expect(back.level).toBe(2);
  });

  it('a sequence of answers: wrong, then back twice clean - and it is off the list; a new mistake starts the count again', () => {
    const { save, play } = planner(11);
    const k = play('sub', mistakes(1));
    const seen: string[] = [];
    // given as task 0; back as 3 (clean, 1 of 2), as 6 (wrong again: the count starts again), 9 (clean), 12 (clean: off)
    const answers: Record<number, { solved: boolean; wrong: number }> = { 3: clean, 6: mistakes(3), 9: clean, 12: clean };
    for (let i = 1; i <= 16; i++) {
      const res = answers[i] ?? clean;
      seen.push(play('sub', res));
      const h = save.hard.list.find((x) => x.k === k);
      if (i === 3) expect(h).toMatchObject({ e: 1, c: 1, at: 3 });
      if (i === 6) expect(h).toMatchObject({ e: 4, c: 0, at: 6 });
      if (i === 9) expect(h).toMatchObject({ e: 4, c: 1, at: 9 });
      if (i === 12) expect(h).toBeUndefined();
    }
    expect(seen.map((s, i) => (s === k ? i + 1 : 0)).filter(Boolean).slice(0, 4)).toEqual([3, 6, 9, 12]);
    expect(save.hard.list.map((h) => h.k)).not.toContain(k);
  });

  it(`stays until solved cleanly ${CLEAN} times: closing a task without an answer does not count`, () => {
    const { save, play } = planner(5);
    const k = play('add', mistakes(1));
    play('count'); play('count');
    expect(play('add', closed)).toBe(k);
    expect(save.hard.list[0]).toMatchObject({ k, c: 0 });
    play('count'); play('count');
    expect(play('add', clean)).toBe(k);
    expect(save.hard.list[0]).toMatchObject({ k, c: 1 });
  });

  it('the composition of a number keeps the missing addend; the house of level 4 stays a house, the addend waits for its own type', () => {
    const { p, save, rng } = planner(9);
    const s = p.next('missing', 3, rng);
    expect(s.type).toBe('missing');
    p.done(s, mistakes(1));
    expect(save.hard.list.map((h) => h.k)).toEqual([sameness(s)]);
    p.done(p.next('count', 1, rng), clean); p.done(p.next('count', 1, rng), clean);
    const house = p.next('house', 4, rng);          // a compose step on level 4 plays the house (R34), never the kept addend
    expect(house.type).toBe('house');
    p.done(house, clean);
    const back = p.next('missing', 3, rng);         // the next missing addend is the example kept
    expect([back.type, sameness(back), back.level]).toEqual(['missing', sameness(s), 3]);
  });

  it('only addition, take away, the composition of a number, the English word of "listen and touch" and the note are kept; the number house is not', () => {
    const { save, play } = planner(4);
    for (const type of TYPES) play(type, mistakes(2), levelsOf(type)[0]);
    expect(save.hard.list.map((h) => h.k.split(':')[0]).sort()).toEqual(['add', 'en_tap', 'missing', 'note', 'sub']);
  });

  it('the example comes back with its question of the bank (R37): the same `ask` as the generator gives', () => {
    const { p, rng } = planner(21);
    const s = p.next('add', 5, rng);
    p.done(s, mistakes(1));
    p.done(p.next('sub', 5, rng), clean); p.done(p.next('sub', 5, rng), clean);
    const back = p.next('add', 5, rng);
    expect(sameness(back)).toBe(sameness(s));
    expect([back.prompt, back.cond, back.hint]).toEqual([s.prompt, s.cond, s.hint]);
    expect(back.cond).toEqual({ key: 'cond_add', vars: { a: (s.body as { a: number }).a, b: (s.body as { b: number }).b } });
  });

  it('a long random game: a kept example is never given again before two other tasks, and leaves only after two clean solves', () => {
    for (const seed of [1, 2, 3]) {
      const { p, save, rng } = planner(seed);
      const answers = mulberry32(seed + 100);
      const lastGiven = new Map<string, number>(), cleanSince = new Map<string, number>();
      for (let i = 0; i < 1500; i++) {
        const type = (['add', 'sub', 'missing', 'count', 'compare'] as const)[randInt(0, 4, answers)];
        const kept = new Set(save.hard.list.map((h) => h.k));
        const s = p.next(type, randInt(3, 5, answers), rng), k = sameness(s);
        if (kept.has(k)) expect(i - lastGiven.get(k)!, `seed ${seed}, task ${i}: ${k}`).toBeGreaterThan(GAP);
        lastGiven.set(k, i);
        const wrong = answers() < 0.3 ? randInt(1, 3, answers) : 0;
        p.done(s, { solved: true, wrong });
        cleanSince.set(k, wrong ? 0 : (cleanSince.get(k) ?? 0) + 1);
        const now = new Set(save.hard.list.map((h) => h.k));
        if (kept.has(k) && !now.has(k) && save.hard.list.length < HARD_MAX) expect(cleanSince.get(k), `${k} left early`).toBe(CLEAN);
        if (wrong && ['add', 'sub', 'missing'].includes(s.type)) expect(now.has(k)).toBe(true);
      }
    }
  });

  it(`keeps at most ${HARD_MAX} examples: the one with the fewest mistakes goes, never the one just noted`, () => {
    // A kept example that is due is always given first, so in a game the list grows slowly; the limit is checked by
    // noting the mistakes of many new examples, made by the generators themselves.
    const { p, save, rng } = planner(13);
    let lastKey = '';
    for (let i = 0; i < 300; i++) {
      const s = generate((['add', 'sub', 'missing'] as const)[i % 3], 5, rng);
      p.done(s, mistakes(i % 7 === 0 ? 3 : 1));
      lastKey = sameness(s);
      expect(save.hard.list.length).toBeLessThanOrEqual(HARD_MAX);
    }
    expect(save.hard.list.length).toBe(HARD_MAX);
    expect(save.hard.list.map((h) => h.k)).toContain(lastKey);
    expect(JSON.stringify(save.hard).length).toBeLessThan(2 * 1024);
  });

  it('over the limit, the example with the fewest mistakes goes, of two alike the older one', () => {
    const save = defaultSave();
    save.hard = { n: 50, list: Array.from({ length: HARD_MAX }, (_, i) => ({ k: `add:${(i % 9) + 1}+${Math.floor(i / 9) + 1}`, l: 3, e: i === 5 || i === 12 ? 1 : 2, c: 0, at: i })) };
    const { p, rng } = planner(1, save);
    p.done(generate('sub', 3, rng), mistakes(1));
    expect(save.hard.list.length).toBe(HARD_MAX);
    expect(save.hard.list.map((h) => h.at)).not.toContain(5);   // e 1, the older of the two
    expect(save.hard.list.map((h) => h.at)).toContain(12);
  });

  it.each([
    ['answers of a child (a third with mistakes)', 0.33],
    ['every answer wrong', 1],
  ])('the whole save is under 20 KB after 500 tasks: %s', (_, share) => {
    const save = defaultSave();
    save.played = true; save.name = 'Зоряна';
    Object.assign(worldState(save, 'fairy'), { quests: { q1: 3, q2: 3, q3: 3, q4: 3, q5: 3 }, starsTaken: [1, 2, 3, 4, 5], pos: [1, 5] });
    for (let d = 10; d < 17; d++) save.playMinutes[`2026-11-${d}`] = 25;
    const { p, rng } = planner(17, save), answers = mulberry32(99);
    for (let i = 0; i < 500; i++) {
      const type = TYPES[randInt(0, TYPES.length - 1, answers)], levels = levelsOf(type);
      const level = levels[randInt(0, levels.length - 1, answers)];
      const s = p.next(type, level, rng);
      const wrong = answers() < share ? randInt(1, 4, answers) : 0;
      p.done(s, { solved: true, wrong });
      recordTask(save, SKILL[s.type], wrong);
    }
    const stored = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => { stored.set(k, v); }, removeItem: () => {} });
    storeSave(save);
    vi.unstubAllGlobals();
    const size = new TextEncoder().encode(stored.get('amw-save')!).length;
    expect(size).toBe(new TextEncoder().encode(JSON.stringify(save)).length);
    expect(size).toBeLessThanOrEqual(20 * 1024);
    expect(save.hard.n).toBe(500);
    expect(save.hard.list.length).toBeLessThanOrEqual(HARD_MAX);
  });

  it('a damaged example in the save is forgotten, the task is a new one', () => {
    const save = defaultSave();
    save.hard = { n: 10, list: [{ k: 'add:99+99', l: 2, e: 3, c: 0, at: 0 }, { k: 'sub:3-5', l: 2, e: 1, c: 0, at: 0 }] };
    const { p, rng } = planner(1, save);
    const s = p.next('add', 2, rng);
    expect(s.type).toBe('add');
    expect(save.hard.list.map((h) => h.k)).toEqual(['sub:3-5']);
    expect(p.next('sub', 2, rng).type).toBe('sub');
    expect(save.hard.list).toEqual([]);
  });
});

describe('a harder example she asked for (LEARN-28): a new one of its level, and its mistake is not kept', () => {
  it('a kept example that is due does not come in its place; it comes with the next task of her own', () => {
    const { p, save, rng, play } = planner(7);
    const first = p.next('add', 3, rng), k = sameness(first);
    p.done(first, mistakes(1));
    play('add', clean, 3); play('add', clean, 3);
    // the kept example is due now: a task she asked for on level 4 is not it
    const asked = p.next('add', 4, rng, true) as Extract<TaskSpec, { type: 'add' }>;
    expect(sameness(asked)).not.toBe(k);
    expect(asked.level).toBe(4);
    expect(asked.body.a).toBeGreaterThanOrEqual(10);            // the numbers of level 4, not an example of level 3
    p.done(asked, clean, true);
    expect(save.hard.list).toEqual([{ k, l: 3, e: 1, c: 0, at: 0 }]);
    // her next task of the usual kind: the example that waited
    const back = p.next('add', 3, rng);
    expect(sameness(back)).toBe(k);
    expect(back.level).toBe(3);
  });

  it.each(['add', 'sub', 'missing'] as const)('a mistake in it keeps nothing, however many wrong answers: none of the next tasks is that example (%s)', (type) => {
    const { p, save, rng } = planner(5);
    const asked = p.next(type, 4, rng, true), k = sameness(asked);
    p.done(asked, mistakes(3), true);
    expect(save.hard.list).toEqual([]);
    const next: TaskSpec[] = [];
    for (let i = 0; i < 12; i++) { const s = p.next(type, 3, rng); p.done(s, clean); next.push(s); }
    expect(next.map(sameness)).not.toContain(k);
    expect(next.map((s) => s.level)).toEqual(next.map(() => 3));
    // the same mistake in a task of her own is kept, as ever
    const own = p.next(type, 3, rng);
    p.done(own, mistakes(3));
    expect(save.hard.list).toEqual([{ k: sameness(own), l: 3, e: 3, c: 0, at: 13 }]);
  });

  it('an example kept already is noted as ever, on the level it was kept with: its mistakes add up, a clean solve counts', () => {
    const { p, save, rng } = planner(3);
    const own = p.next('sub', 3, rng), k = sameness(own);
    p.done(own, mistakes(2));
    // the very example again, as a task she asked for a level higher
    p.done({ ...own, level: 4 }, mistakes(1), true);
    expect(save.hard.list).toEqual([{ k, l: 3, e: 3, c: 0, at: expect.any(Number) }]);
    p.done({ ...own, level: 4 }, clean, true);
    expect(save.hard.list[0]).toMatchObject({ k, l: 3, e: 3, c: 1 });
    p.done({ ...own, level: 4 }, clean, true);
    expect(save.hard.list).toEqual([]);
  });

  it('the task before it is not given again (LEARN-13), and it takes its number in the row of tasks', () => {
    const { p, save, rng } = planner(9);
    for (let i = 0; i < 40; i++) {
      const own = p.next('add', 4, rng);
      p.done(own, clean);
      const asked = p.next('add', 5, rng, true);
      p.done(asked, clean, true);
      expect(sameness(asked), `pair ${i}`).not.toBe(sameness(own));
    }
    expect(save.hard.n).toBe(80);
  });
});

describe('no task twice in a row (LEARN-13, R19, R20)', () => {
  const PAIRS = 1000;
  const cases = TYPES.flatMap((type) => levelsOf(type).map((level) => [type, level] as const));

  it.each(cases)(`%s, level %i: ${PAIRS} pairs of neighbouring tasks, none the same`, (type, level) => {
    const { p, rng } = planner(level * 1000 + TYPES.indexOf(type));
    let prev = sameness(p.next(type, level, rng));
    for (let i = 0; i < PAIRS; i++) {
      const s = p.next(type, level, rng), k = sameness(s);
      expect(k, `pair ${i}`).not.toBe(prev);
      expect(s.type).toBe(type);
      p.done(s, clean);
      prev = k;
    }
  });

  it(`a game of mixed types with mistakes (the examples coming back among them): ${PAIRS} pairs, none the same`, () => {
    const { p, rng } = planner(31), answers = mulberry32(32);
    let prev = '';
    for (let i = 0; i <= PAIRS; i++) {
      const type = (['add', 'sub', 'missing', 'house', 'count'] as const)[randInt(0, 4, answers)];
      const s = p.next(type, randInt(1, 5, answers), rng), k = sameness(s);
      if (i > 0) expect(k, `pair ${i}`).not.toBe(prev);
      p.done(s, { solved: true, wrong: answers() < 0.4 ? 1 : 0 });
      prev = k;
    }
  });

  it.each([2, 3, 4, 5])('from level %i no addition or take away has a one in both numbers', (level) => {
    const { p, rng } = planner(level);
    for (let i = 0; i < PAIRS; i++) {
      const a = p.next('add', level, rng).body as { a: number; b: number };
      const s = p.next('sub', level, rng).body as { total: number; gone: number };
      expect(a.a === 1 && a.b === 1, `1 + 1 on level ${level}`).toBe(false);
      expect(s.total === 1 && s.gone === 1, `1 - 1 on level ${level}`).toBe(false);
    }
  });

  it('one seed gives one sequence of tasks (ARCH-08), with the same answers', () => {
    const run = () => {
      const p = createPlanner(defaultSave()), rng = createRng('42'), answers = mulberry32(5), out: TaskSpec[] = [];
      for (let i = 0; i < 300; i++) {
        const s = p.next(TYPES[i % TYPES.length], 3, rng);
        p.done(s, { solved: true, wrong: answers() < 0.3 ? 1 : 0 });
        out.push(s);
      }
      return out;
    };
    expect(run()).toEqual(run());
  });
});

describe('replaying a finished chain trains a weak skill, in turn (LEARN-16, R23, R24)', () => {
  const skillOf = (step: string): SkillId => (step === 'compose' ? 'compose' : SKILL[step as TaskType]);
  /** A save whose skills have these last answers, the oldest first: "1" right at the first try, "0" not. */
  const answered = (by: Partial<Record<SkillId, string>>, ring: string[] = [], replayed: Record<string, string> = {}) => {
    const s = defaultSave();
    s.answers = Object.fromEntries(Object.entries(by).map(([k, oks]) => [k, [...oks!].map((c) => ({ t: 'add', ok: c === '1' ? 1 : 0, d: '2026-12-06' }))])) as Save['answers'];
    s.recentSkills = ring;
    s.replayed = replayed;
    return s;
  };
  const picks = (steps: string[], save: Save, place?: string) => new Set(Array.from({ length: 200 }, (_, i) => weakest(steps, skillOf, save, mulberry32(i), place)));

  it('a weak skill - below 80 % right at the first try of its last ten answers: the weakest of them, whatever the rng', () => {
    const save = answered({ add: '1111111111', sub: '1111100000', compare: '1111111100', count: '1110000000' });
    expect(picks(['add', 'sub', 'compare', 'count'], save)).toEqual(new Set(['count']));
    expect(picks(['add', 'sub', 'compare'], save)).toEqual(new Set(['sub']));        // 80 % is not weak
    expect(WEAK_ANSWERS).toBe(10); expect(WEAK_SHARE).toBe(0.8); expect(WEAK_KNOWN).toBe(3);
  });

  it('by the last ten answers, not the whole game: mistakes before them do not make a skill weak', () => {
    const save = answered({ compare: '0000000000' + '1111111111', add: '1111111111' }, ['add', 'compare', 'sub']);
    Object.assign(save.skills.compare, { tasks: 20, first: 10 });                    // half over the whole game
    expect(recentShare(save, 'compare')).toBe(1);
    expect(picks(['add', 'compare'], save)).toEqual(new Set(['add']));              // none weak: the one played longest ago
  });

  it('a skill with fewer than three answers is not known yet: it takes its turn, a weak one goes first', () => {
    expect(recentShare(answered({ compose: '00' }), 'compose')).toBeNull();
    expect(picks(['add', 'compose'], answered({ add: '1111110000', compose: '00' }))).toEqual(new Set(['add']));
    expect(picks(['add', 'compose'], answered({ add: '1111111111' }, ['add']))).toEqual(new Set(['compose']));
  });

  it('not the skill of the task just before, nor the one the place replayed last - while another step is left', () => {
    const all = { add: '1111100000', sub: '1111100000', compare: '1111100000' };
    expect(picks(['add', 'sub', 'compare'], answered(all, ['compare'], { 'fairy:unicorn': 'sub' }), 'fairy:unicorn')).toEqual(new Set(['add']));
    // another place: its own last replay is not this one's
    expect(picks(['add', 'sub', 'compare'], answered(all, ['compare'], { 'fairy:unicorn': 'sub' }), 'fairy:queen')).toEqual(new Set(['add', 'sub']));
    // two steps: the place's own last is given up first - no skill twice in a row comes first; one step - that one
    expect(picks(['add', 'compare'], answered(all, ['compare'], { p: 'add' }), 'p')).toEqual(new Set(['add']));
    expect(picks(['compare'], answered(all, ['compare'], { p: 'compare' }), 'p')).toEqual(new Set(['compare']));
  });

  it('of skills alike, the one played longest ago; then one draw of the rng', () => {
    expect(picks(['add', 'sub'], answered({ add: '1111100000', sub: '1111100000' }, ['sub', 'count', 'add', 'count']))).toEqual(new Set(['sub']));
    expect(picks(['add', 'sub'], answered({ add: '1111100000', sub: '1111100000' }))).toEqual(new Set(['add', 'sub']));
    let draws = 0;
    const rng = () => { draws++; return 0.5; };
    weakest(['add', 'sub', 'count'], skillOf, answered({ add: '11', sub: '11', count: '11' }), rng);
    expect(draws).toBe(1);
  });

  // one slip in a skill played a dozen times, against a few clean tasks of the others: the rule of before made it the
  // weakest of the whole game at every replay of the characters that have it, for good
  it('one slip in a skill played often, the others clean and rare: ten replays of the unicorn and the queen take turns', () => {
    const save = answered({ compare: '1111' + '0' + '1111111', add: '11', sub: '1', memory: '11' }, ['sub', 'compare', 'add', 'compare']);
    // and the counts of the whole game alike (the rule of before read these)
    for (const [k, tasks, first] of [['compare', 12, 11], ['add', 2, 2], ['sub', 1, 1], ['memory', 2, 2]] as const) Object.assign(save.skills[k], { tasks, first });
    const of = { skill: (step: TaskType) => SKILL[step], subject: (step: TaskType) => SUBJECT_OF[step] };
    const places: [string, TaskType[]][] = [['fairy:unicorn', ['add', 'compare']], ['fairy:queen', ['simon', 'compare', 'sub']]];
    const rng = mulberry32(6), played: SkillId[] = [];
    for (let i = 0; i < 10; i++) {
      const [place, steps] = places[i % 2];
      const step = replayStep(steps, of, save, rng, place);
      played.push(SKILL[step]);
      recordTask(save, SKILL[step], 0, false, { type: step, ms: 5000 });
    }
    expect(played.filter((s) => s === 'compare').length, played.join(' ')).toBeLessThanOrEqual(5);
    for (let i = 1; i < played.length; i++) expect(played[i] === 'compare' && played[i - 1] === 'compare', played.join(' ')).toBe(false);
    expect(new Set(played).size, played.join(' ')).toBeGreaterThanOrEqual(3);
  });

  it('the ring of the last skills and the last replay of each place are kept in the save and read back', () => {
    const save = defaultSave();
    for (let i = 0; i < 14; i++) recordTask(save, i % 2 ? 'add' : 'compare', 0, false);
    expect(save.recentSkills).toHaveLength(10);
    expect(save.recentSkills!.at(-1)).toBe('add');
    replayStep(['add', 'compare'] as TaskType[], { skill: (s) => SKILL[s], subject: (s) => SUBJECT_OF[s] }, save, mulberry32(1), 'fairy:unicorn');
    expect(save.replayed).toEqual({ 'fairy:unicorn': expect.stringMatching(/^(add|compare)$/) });
    storeSave(save);
    const back = loadSave();
    expect(back.recentSkills).toEqual(save.recentSkills);
    expect(back.replayed).toEqual(save.replayed);
    // a damaged ring and record are mended: names of skills only, the last ten of the ring
    storeSave({ ...save, recentSkills: ['add', 7, 'Bad!', ...Array(12).fill('sub')], replayed: { 'fairy:unicorn': 'add', '': 'sub', x: 5, y: 'Bad!' } } as unknown as Save);
    const mended = loadSave();
    expect(mended.recentSkills).toEqual(Array(10).fill('sub'));
    expect(mended.replayed).toEqual({ 'fairy:unicorn': 'add' });
  });
});

describe('the subjects alternate (Season 2, step 2, part I; layout §4)', () => {
  type Step = TaskType | SkillStep;
  const skillOf = (step: Step): SkillId => (isSkillStep(step) ? step : SKILL[step]);
  const subjectOf = (step: Step): Subject => SUBJECT_OF[typeOf(step, 1)];
  const of = { skill: skillOf, subject: subjectOf };
  const met = (save: Save, english = true) => { save.pip.met = true; save.english = english; return save; };
  /** The last answers of the skills, the oldest first: "1" right at the first try, "0" not (LEARN-16 reads them). */
  const answered = (save: Save, by: Partial<Record<SkillId, string>>) => {
    save.answers = Object.fromEntries(Object.entries(by).map(([k, oks]) => [k, [...oks!].map((c) => ({ t: 'add', ok: c === '1' ? 1 : 0, d: '2026-12-06' }))])) as Save['answers'];
    return save;
  };

  describe('the ring of the last subjects', () => {
    it('a task solved is noted with its subject - with mistakes too; a task closed is not', () => {
      const { p, save, rng } = planner(3);
      const run = (type: TaskType, res: { solved: boolean; wrong: number }) => p.done(p.next(type, 3, rng), res);
      run('add', clean);
      run('pattern', mistakes(2));
      run('sub', closed);
      run('en_tap', clean);
      run('note', clean);
      run('en_count', clean);
      run('story', clean);
      expect(save.recent).toEqual(['math', 'logic', 'en', 'read', 'en', 'math']);
    });

    it('every kind is noted as its subject', () => {
      for (const type of TYPES) {
        const { p, save, rng } = planner(5);
        p.done(p.next(type, levelsOf(type)[0], rng), clean);
        expect(save.recent, type).toEqual([SUBJECT_OF[type]]);
      }
    });

    it('a harder example she asked for is a task played as any other', () => {
      const { p, save, rng } = planner(2);
      p.done(p.next('add', 4, rng, true), mistakes(1), true);
      expect(save.recent).toEqual(['math']);
    });

    it(`the ring keeps the last ${RECENT_KEPT}`, () => {
      const { p, save, rng } = planner(4);
      for (let i = 0; i < RECENT_KEPT + 5; i++) p.done(p.next(i < 5 ? 'pattern' : 'add', 2, rng), clean);
      expect(save.recent).toEqual(Array(RECENT_KEPT).fill('math'));
    });
  });

  describe('the first pass of a chain is not touched (R10)', () => {
    // the prints are of the tasks of before «Перевір мене!» (./cat-check.ts, its own test), which draws for its example
    beforeEach(() => { checkAuto.held = true; });
    afterEach(() => { checkAuto.held = false; });
    const CHAINS: Step[][] = [['count', 'compare', 'pattern'], ['add', 'odd', 'sub'], ['order', 'pairs', 'compose'], ['sort', 'simon', 'missing'], ['add', 'sub', 'count']];
    /** Five chains played step by step, as a conversation does: the level of the step's skill, the planner's task, its end recorded. */
    function firstPass(seed: string, prepare: (save: Save) => void = () => {}) {
      const save = defaultSave();
      prepare(save);
      const p = createPlanner(save), rng = createRng(seed), answers = mulberry32(11), out: string[] = [];
      for (const chain of CHAINS) for (const step of chain) {
        const skill = skillOf(step), level = levelFor(save, skill);
        const spec = p.next(typeOf(step, level), level, rng);
        const wrong = answers() < 0.25 ? 1 : 0;
        p.done(spec, { solved: true, wrong });
        recordTask(save, skill, wrong, false);
        out.push(`${spec.level} ${sameness(spec)}`);
      }
      return out;
    }
    /** A short print of a list of tasks (FNV-1a). */
    const print = (xs: string[]) => { let h = 0x811c9dc5; for (const c of xs.join('|')) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16); };

    it('one seed plays the tasks it played before part I: the print of the fifteen tasks taken before the change', () => {
      expect(firstPass('first-pass').slice(0, 4)).toEqual(FIRST_FOUR);
      expect(print(firstPass('first-pass'))).toBe(PRINT_A);
      expect(print(firstPass('another seed'))).toBe(PRINT_B);
    });

    it('whatever the ring holds, with Pip met, English off or the shares moved: the same tasks', () => {
      const plain = firstPass('first-pass');
      expect(firstPass('first-pass', (s) => { s.recent = Array<Subject>(RECENT_KEPT).fill('math'); })).toEqual(plain);
      expect(firstPass('first-pass', (s) => { met(s); s.recent = ['logic', 'en', 'read']; })).toEqual(plain);
      expect(firstPass('first-pass', (s) => { met(s, false); s.shares = { math: 0.5, logic: 1.5, en: 1.5, read: 1.5 }; })).toEqual(plain);
    });

    it('its tasks are counted in the ring all the same: the shares see what she played', () => {
      const save = defaultSave();
      const p = createPlanner(save), rng = createRng('1');
      for (const step of CHAINS[0]) p.done(p.next(typeOf(step, 2), 2, rng), clean);
      expect(save.recent).toEqual(['math', 'math', 'logic']);
    });
  });

  describe('a replay: the subject first, then the weakest skill', () => {
    const picks = (steps: Step[], save: Save) => new Set(Array.from({ length: 200 }, (_, i) => replayStep(steps, of, save, mulberry32(i))));

    it('steps of one subject: the pick of `weakest` among them', () => {
      const save = answered(defaultSave(), { count: '1111', add: '1111111110', sub: '1111100000', compare: '110' });
      const steps: Step[] = ['count', 'add', 'sub', 'compare'];
      for (let i = 0; i < 50; i++) expect(replayStep(steps, of, save, mulberry32(i))).toBe(weakest(steps, skillOf, save, mulberry32(i)));
      expect(picks(steps, save)).toEqual(new Set(['sub']));
      save.recent = ['math'];                                   // mathematics again: the place has nothing else
      expect(picks(steps, save)).toEqual(new Set(['sub']));
    });

    it('a character of mathematics and logic: not the subject of the task before, though its skill is the weakest', () => {
      const save = answered(defaultSave(), { add: '1000000000', pattern: '1111111111', sub: '1111111110' });
      const steps: Step[] = ['add', 'pattern', 'sub'];
      save.recent = ['math'];
      expect(picks(steps, save)).toEqual(new Set(['pattern']));       // logic, however well she does it
      save.recent = ['math', 'logic'];
      expect(picks(steps, save)).toEqual(new Set(['add']));           // mathematics: the weak one of its two steps
    });

    it('nothing played yet: the subject of the largest share, and its weak step', () => {
      const save = answered(defaultSave(), { pattern: '0000000000', add: '1111111110', count: '1111100000' });
      expect(picks(['add', 'pattern', 'count'], save)).toEqual(new Set(['count']));
    });

    it('the subject furthest behind its share: after mathematics and logic in turn, English, then reading', () => {
      const save = met(defaultSave());
      const steps: Step[] = ['add', 'pattern', ...newSubjectKinds(save)];
      save.recent = ['math', 'logic', 'math', 'logic', 'math', 'logic'];
      const first = replayStep(steps, of, save, mulberry32(1));
      expect(subjectOf(first)).toBe('en');
      save.recent.push('en');
      expect(['note', 'tell']).toContain(replayStep(steps, of, save, mulberry32(1)));
    });

    it('before Pip is met a replay has no English and no reading; with English off - reading, never English', () => {
      const play = (save: Save, n = 400) => {
        const p = createPlanner(save), rng = mulberry32(8), out: Step[] = [];
        for (let i = 0; i < n; i++) {
          const step = replayStep(['add', 'sub', 'pattern', ...newSubjectKinds(save)], of, save, rng);
          const skill = skillOf(step), level = levelFor(save, skill);
          p.done(p.next(typeOf(step, level), level, rng), clean);
          out.push(step);
        }
        return out;
      };
      const before = play(defaultSave());
      expect(new Set(before.map(subjectOf))).toEqual(new Set(['math', 'logic']));
      for (let i = 1; i < before.length; i++) expect(subjectOf(before[i]), `replay ${i}`).not.toBe(subjectOf(before[i - 1]));
      const off = play(met(defaultSave(), false));
      expect(new Set(off.map(subjectOf))).toEqual(new Set(['math', 'logic', 'read']));
      const on = play(met(defaultSave()));
      expect(new Set(on.map(subjectOf))).toEqual(new Set(SUBJECTS));
      expect(new Set(on)).toEqual(new Set(['add', 'sub', 'pattern', 'en_tap', 'en_count', 'en_give', 'note', 'tell']));
    });

    it('400 replays through the planner with Pip met: never two of a subject in a row, the shares 9 / 5 / 3 / 3 of 20 give or take one', () => {
      const save = met(defaultSave());
      const p = createPlanner(save), rng = mulberry32(21), answers = mulberry32(4);
      let last: Subject | null = null;
      for (let i = 0; i < 400; i++) {
        const step = replayStep(['add', 'sub', 'pattern', 'odd', ...newSubjectKinds(save)], of, save, rng);
        const skill = skillOf(step), level = levelFor(save, skill);
        const wrong = answers() < 0.3 ? 1 : 0;
        p.done(p.next(typeOf(step, level), level, rng), { solved: true, wrong });
        recordTask(save, skill, wrong, false);
        expect(subjectOf(step), `replay ${i}`).not.toBe(last);
        last = subjectOf(step);
        if (i >= RECENT_KEPT) {
          const n = (k: Subject) => save.recent.filter((r) => r === k).length;
          expect([Math.abs(n('math') - 9), Math.abs(n('logic') - 5), Math.abs(n('en') - 3), Math.abs(n('read') - 3)].every((d) => d <= 1), `replay ${i}: ${save.recent.join(' ')}`).toBe(true);
        }
      }
    });

    it('the parent\'s shares are read from the save at every replay: English x1.5 and mathematics x0.5 give more English', () => {
      const count = (shares: Save['shares']) => {
        const save = met(defaultSave());
        save.shares = shares;
        const p = createPlanner(save), rng = mulberry32(2);
        let en = 0;
        for (let i = 0; i < 200; i++) {
          const step = replayStep(['add', 'pattern', ...newSubjectKinds(save)], of, save, rng);
          if (subjectOf(step) === 'en') en++;
          p.done(p.next(typeOf(step, 2), 2, rng), clean);
        }
        return en;
      };
      expect(count({ math: 0.5, logic: 1, en: 1.5, read: 1 })).toBeGreaterThan(count({ math: 1, logic: 1, en: 1, read: 1 }) + 10);
    });

    it('English turned off: a place that still names an English step never gets it while it has another', () => {
      const save = met(defaultSave(), false);
      const p = createPlanner(save), rng = mulberry32(6);
      for (let i = 0; i < 200; i++) {
        const step = replayStep(['add', 'en_tap', 'en_count', 'note'], of, save, rng);
        expect(subjectOf(step), `replay ${i}`).not.toBe('en');
        p.done(p.next(typeOf(step, 2), 2, rng), clean);
      }
      // ... and a place of English alone still gives its step: something must be played
      expect(replayStep(['en_tap'], of, save, rng)).toBe('en_tap');
    });

    it('draws the rng once, as the replay before it', () => {
      let draws = 0;
      const rng = () => { draws++; return 0.5; };
      replayStep(['add', 'sub', 'pattern', 'en_tap', 'note'], of, met(defaultSave()), rng);
      expect(draws).toBe(1);
    });
  });
});

describe('the conversations give their tasks through the planner', () => {
  const sources = import.meta.glob(['./dialogue.ts', './context.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
  const dialogue = sources['./dialogue.ts'];

  it('both the step of a chain and the replay are planned; the replay picks a weak step, in turn', () => {
    // Both open their panel task through `panelTask`, which may first put an example in breadth in the place of the
    // usual one (LEARN-27, src/game/wide.ts); the harder example she asks for (LEARN-28, `dare`) is planned as well.
    const planned = [...dialogue.matchAll(/plan\.runTask\(/g)];
    expect(planned.length).toBe(2);
    // ... as a task she asked for (the last argument): a new example of that level, its mistake not kept
    expect(dialogue).toMatch(/async function dare\([^\n]*\n(?:[^\n]*\n){3}\s*const res = await task\(\(\) => plan\.runTask\(typeOf\(step, level\), level, hooksFor\(q\.emoji\), g\.rng, true\)\);/);
    expect(dialogue).toMatch(/const panelTask = [^\n]*\n[^\n]*\n\s*return plan\.runTask\(type, level, hooksFor\(emoji\), g\.rng\);/);
    expect([...dialogue.matchAll(/task\(\(\) => [^;\n]*panelTask\(/g)].length).toBe(2);
    expect(dialogue).not.toMatch(/[^.]\brunTask\(/);                 // no task of the panel past the planner
    // one planner for the session (`g.plan`, src/game/context.ts): the conversations and the mysterious stars draw from it
    expect(dialogue).toMatch(/const \{ plan \} = g;/);
    expect(sources['./context.ts']).toMatch(/plan: createPlanner\(save\),/);
    // the replay: the subject first, then the weakest step of it (part I) - of its own games and of the new subjects
    // ... the character's own place (LEARN-16: not its own last replay)
    // ... and, where its games are of mathematics, a funny word problem (LEARN-41, src/s2/subjects.ts `storyKinds`)
    expect(dialogue).toMatch(/const own: PanelStep\[\] = \(q\.plays \?\? q\.steps\)\.filter\(isPanel\);\n(?:\s*\/\/[^\n]*\n)?\s*const also = \[\.\.\.newSubjectKinds\(save\), \.\.\.storyKinds\(own\.map\(subjectOf\)\)\];\n\s*const step = replayStep\(\[\.\.\.own, \.\.\.also\], \{ skill: skillOf, subject: subjectOf \}, save, g\.rng, `\$\{g\.worldId\}:\$\{q\.id\}`\)/);
    expect(dialogue).toMatch(/const subjectOf = \(s: PanelStep\): Subject => SUBJECT_OF\[typeOf\(s, 1\)\];/);
    expect(dialogue).not.toMatch(/\bweakest\(/);                    // no replay past the subjects
    expect(dialogue).not.toMatch(/pick\(q\.steps/);
    // the harder example is offered after a game of the character's own only
    expect(dialogue).toMatch(/if \(own\.includes\(step\) && mayDare\(save, skill, level, res\) && await dare\(n, step, skill, level\)\)/);
  });
});

// ---------- the planner on the panel: a task with a mistake is noted when it ends ----------

const MARKUP = '<div id="task" class="hidden"><button id="taskClose"></button>'
  + '<div id="taskStage" class="t-stage"></div><div id="taskOpts" class="t-opts"></div></div>';
const hooks: TaskHooks = {
  prompt: () => {}, number: () => {}, good: () => {},
  wrong: () => Promise.resolve() as Spoken, hint: () => Promise.resolve() as Spoken,
};

describe('runTask through the planner', () => {
  beforeEach(() => { vi.useFakeTimers(); document.body.innerHTML = MARKUP; });
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); document.body.innerHTML = ''; });

  /**
   * Plays the next add task through `p.runTask` with `wrongTaps` wrong answers first. Which answer is right is known
   * from a twin planner that was given the same tasks: one seed, one task.
   */
  async function solve(p: ReturnType<typeof createPlanner>, twin: ReturnType<typeof createPlanner>, seed: number, wrongTaps: number) {
    const spec = twin.next('add', 2, mulberry32(seed));
    const done = p.runTask('add', 2, hooks, mulberry32(seed));
    const right = String((spec.body as { answer: number }).answer);
    for (let i = 0; i < wrongTaps; i++) {
      const wrong = [...document.querySelectorAll<HTMLElement>('#taskOpts button')].find((b) => b.textContent !== right)!;
      wrong.dispatchEvent(new PointerEvent('pointerdown'));
      await vi.advanceTimersByTimeAsync(100);
    }
    expect(cheatTask()).toBe(true);
    await vi.advanceTimersByTimeAsync(2000);
    const res = await done;
    twin.done(spec, res);
    return { res, spec };
  }

  it('a mistake on the panel keeps the example, a clean solve does not', async () => {
    const save = defaultSave(), p = createPlanner(save), twin = createPlanner(defaultSave());
    const first = await solve(p, twin, 8, 0);
    expect(first.res).toEqual({ solved: true, wrong: 0 });
    expect(save.hard.list).toEqual([]);
    const second = await solve(p, twin, 9, 1);
    expect(second.res).toEqual({ solved: true, wrong: 1 });
    expect(save.hard.list).toEqual([{ k: sameness(second.spec), l: 2, e: 1, c: 0, at: 1 }]);
    expect(save.hard.n).toBe(2);
  });
});

// ---------- the parents' section: the five hardest examples (PLAY-15, R27) ----------

const IDS = ['book', 'parents', 'btnBook', 'bookClose', 'btnParents', 'btnShop', 'colTitle', 'shards', 'colStats', 'gate', 'pBody', 'pTitle', 'gateQ', 'parentsClose'];
describe('the parents\' section shows the five hardest examples (PLAY-15)', () => {
  const g = globalThis as Record<string, unknown>;
  beforeAll(() => { g.__BUILD_DATE__ = '2026-11-17'; g.__BUILD_COMMIT__ = 'abc1234'; });

  async function open(save: Save) {
    document.body.innerHTML = IDS.map((id) => `<div id="${id}"></div>`).join('') + '<input id="gateA">';
    const { initBook } = await import('../ui/ui');
    initBook(save, { parts: () => [], stats: () => [] }, { change() {}, reset() {}, open() {}, shop() {} });
    document.getElementById('btnParents')!.click();
    const [, a, b] = /(\d+) × (\d+)/.exec(document.getElementById('gateQ')!.textContent!)!.map(Number);
    const gateA = document.getElementById('gateA') as HTMLInputElement;
    gateA.value = String(a * b); gateA.dispatchEvent(new Event('input'));
    return document.getElementById('pHard')!;
  }

  it('the most mistakes first, of two alike the one met last; written in numbers', async () => {
    const save = defaultSave();
    const ex = (k: string, e: number, at: number) => ({ k, l: 5, e, c: 0, at });
    save.hard = { n: 40, list: [ex('add:2+3', 1, 1), ex('sub:13-6', 4, 2), ex('add:8+5', 6, 3), ex('missing:3+?=7', 2, 4),
      ex('add:7+6', 2, 9), ex('sub:9-4', 1, 6), ex('missing:8+?=13', 3, 7)] };
    expect(hardest(save)).toEqual(['8 + 5', '13 − 6', '8 + ? = 13', '7 + 6', '3 + ? = 7']);
    const block = await open(save);
    expect(block.hidden).toBe(false);
    expect(block.textContent).toMatch(/^(Пʼять найважчих прикладів|Пять самых трудных примеров) · 8 \+ 5 · 13 − 6 · 8 \+ \? = 13 · 7 \+ 6 · 3 \+ \? = 7$/);
  });

  it('none yet: the line says so', async () => {
    const block = await open(defaultSave());
    expect(block.textContent).toMatch(/(немає прикладів|нет примеров)/);
  });

  it('a mistake in a game shows in the section', async () => {
    const { p, save, rng } = planner(3);
    const s = p.next('sub', 5, rng);
    p.done(s, mistakes(2));
    const body = s.body as { total: number; gone: number };
    expect((await open(save)).textContent).toContain(`${body.total} − ${body.gone}`);
  });
});
