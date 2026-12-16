// @vitest-environment happy-dom
/**
 * The magic board (./trainer.ts): what a session pays and when, the days in a row, the types of a skill, a session
 * played and one closed half way. Mutations it must catch: the second star of a day going on from yesterday, the limit
 * of paid sessions, a missed day starting the run again, the answers recorded, a closed session paying nothing.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import { BOARD_PAY, SKILL_PAY, TRAIN_PAID, TRAIN_TASKS, runTraining, sessionPay, skillPrice, trainDays, trainPays, trainReward, trainSkills, trainType, type TrainHost } from './trainer';
import { dayKey } from './playtime';
import { BOARD_GIVES, STROKES } from './board-finds';
import type { CollectKind } from './collections';
import type { TaskResult } from './taskviews/panel';
import type { TaskType } from './tasks/types';

const fresh = (): Pick<Save, 'train'> => ({});

describe('the stars of a session and the days in a row', () => {
  it('the first session ever pays 1; the next ones of the day 1 each, up to TRAIN_PAID, then 0', () => {
    const s = fresh();
    expect(trainReward(s, '2026-11-27')).toEqual({ pay: 1, again: false, days: 1 });
    for (let i = 1; i < TRAIN_PAID; i++) expect(trainReward(s, '2026-11-27').pay).toBe(1);
    expect(trainReward(s, '2026-11-27').pay).toBe(0);
    expect(trainReward(s, '2026-11-27').pay).toBe(0);
    expect(s.train).toEqual({ days: 1, last: '2026-11-27', paid: TRAIN_PAID });
  });

  it('the first session of a day going on from yesterday pays 2 and says so; the next one of that day 1', () => {
    const s = fresh();
    trainReward(s, '2026-11-26');
    expect(trainReward(s, '2026-11-27')).toEqual({ pay: 2, again: true, days: 2 });
    expect(trainReward(s, '2026-11-27')).toEqual({ pay: 1, again: false, days: 2 });
    expect(trainReward(s, '2026-11-28')).toEqual({ pay: 2, again: true, days: 3 });
  });

  it('across a month\'s end too', () => {
    const s: Pick<Save, 'train'> = { train: { days: 5, last: '2026-11-30', paid: 3 } };
    expect(trainReward(s, '2026-12-01')).toEqual({ pay: 2, again: true, days: 6 });
  });

  it('a day missed starts the run again quietly: 1 star, one day', () => {
    const s: Pick<Save, 'train'> = { train: { days: 6, last: '2026-11-25', paid: 1 } };
    expect(trainDays(s, '2026-11-27')).toBe(0);
    expect(trainReward(s, '2026-11-27')).toEqual({ pay: 1, again: false, days: 1 });
  });

  it('the days shown: the run while it is of today or yesterday, else none', () => {
    const s: Pick<Save, 'train'> = { train: { days: 4, last: '2026-11-26', paid: 1 } };
    expect(trainDays(s, '2026-11-26')).toBe(4);
    expect(trainDays(s, '2026-11-27')).toBe(4);
    expect(trainDays(s, '2026-11-28')).toBe(0);
    expect(trainDays(fresh(), '2026-11-27')).toBe(0);
  });
});

describe('the tasks of a skill', () => {
  const rng = () => 0.3;
  it('a skill whose type follows its level plays that type', () => {
    expect(trainType('series', 4, 0, rng)).toBe('neighbors');
    expect(trainType('series', 2, 0, rng)).toBe('order');
    expect(trainType('compose', 4, 0, rng)).toBe('house');
    expect(trainType('compose', 3, 0, rng)).toBe('missing');
    expect(trainType('compare', 5, 0, rng)).toBe('signs');
    expect(trainType('add', 3, 5, rng)).toBe('add');
  });
  it('a skill of two types plays both in a session', () => {
    const types = new Set(Array.from({ length: TRAIN_TASKS }, (_, i) => trainType('memory', 2, i, rng)));
    expect(types).toEqual(new Set(['pairs', 'simon']));
  });
  it('the board offers the skills the parents\' section shows', () => {
    const s = defaultSave();
    expect(trainSkills(s)).not.toContain('attention');
    s.skills.attention = { level: 1, streak: 0, tasks: 1, first: 1, errors: 0 };
    expect(trainSkills(s)).toContain('attention');
    // a skill of the second season, shown once played, is not offered while the board has no tasks of it
    s.skills.en_words = { level: 2, streak: 0, tasks: 3, first: 1, errors: 0 };
    expect(trainSkills(s)).not.toContain('en_words');
    expect(() => trainType('en_words', 2, 0, () => 0.5)).toThrow();
  });
  it('«Задачі» (LEARN-41): offered once a funny word problem was played; its tasks are the problems on every level', () => {
    const s = defaultSave();
    expect(trainSkills(s)).not.toContain('problems');
    s.skills.problems = { level: 1, streak: 0, tasks: 1, first: 1, errors: 0 };
    expect(trainSkills(s)).toContain('problems');
    for (let level = 1; level <= 5; level++) for (let i = 0; i < TRAIN_TASKS; i++) expect(trainType('problems', level, i, rng)).toBe('riddle');
  });
});

/** A host whose tasks end as `results` say, one after another. */
function host(results: TaskResult[]) {
  const save = defaultSave();
  const asked: { type: TaskType; level: number }[] = [], stars: number[] = [];
  let persisted = 0, praised = 0, i = 0;
  const g = {
    save, rng: () => 0.5,
    task: (open: () => Promise<TaskResult>) => open(),
    plan: { runTask: (type: TaskType, level: number) => { asked.push({ type, level }); return Promise.resolve(results[i++] ?? { solved: true, wrong: 0 }); } },
    hooksFor: () => ({}),
    addStars: (n: number) => { stars.push(n); },
    above: () => new THREE.Vector3(),
    hero: { root: { position: new THREE.Vector3() } },
    praise: async () => { praised++; },
    persist: () => { persisted++; },
  } as unknown as TrainHost;
  return { g, save, asked, stars, get persisted() { return persisted; }, get praised() { return praised; } };
}

describe('a session', () => {
  it('played to its end: TRAIN_TASKS tasks recorded in the skill, a star, the praise', async () => {
    const h = host([]);
    expect(await runTraining(h.g, 'add')).toBe('done');
    expect(h.asked).toHaveLength(TRAIN_TASKS);
    expect(h.save.skills.add.tasks).toBe(TRAIN_TASKS);
    expect(h.stars).toEqual([25]);
    expect(h.praised).toBe(1);
    expect(h.save.train?.paid).toBe(1);
  });

  it('a session of «Задачі»: funny word problems at the skill\'s level, recorded in it - a late skill gets its field', async () => {
    const h = host([]);
    h.save.skills.problems = { level: 2, streak: 0, tasks: 1, first: 1, errors: 0, settled: true };
    expect(await runTraining(h.g, 'problems')).toBe('done');
    expect(h.asked.map((a) => a.type)).toEqual(Array(TRAIN_TASKS).fill('riddle'));
    expect(h.asked[0].level).toBe(2);
    expect(h.save.skills.problems.tasks).toBe(1 + TRAIN_TASKS);
    expect(h.stars).toEqual([25]);
  });

  it('every task at the level the skill has then: two clean solves step it up once its fast climb is over', async () => {
    const h = host([]);
    h.save.skills.add.level = 1;
    h.save.skills.add.settled = true;              // the rule of the card (LEARN-15): a level for two clean solves in a row
    await runTraining(h.g, 'add');
    expect(h.asked.map((a) => a.level)).toEqual([1, 1, 2, 2]);
  });

  it('every task at the level the skill has then: in the fast climb each clean solve steps it up', async () => {
    const h = host([]);
    h.save.skills.add.level = 1;
    await runTraining(h.g, 'add');
    expect(h.asked.map((a) => a.level)).toEqual([1, 2, 3, 4]);
    expect(h.save.skills.add).not.toHaveProperty('settled');
  });

  it('a task with two wrong answers ends the climb in the middle of a session: the next levels follow the rule of the card', async () => {
    const h = host([{ solved: true, wrong: 0 }, { solved: true, wrong: 2 }]);
    h.save.skills.add.level = 1;
    await runTraining(h.g, 'add');
    expect(h.asked.map((a) => a.level)).toEqual([1, 2, 2, 2]);
    expect(h.save.skills.add.settled).toBe(true);
  });

  it('closed half way: what was solved is recorded, nothing paid, no day counted', async () => {
    const h = host([{ solved: true, wrong: 1 }, { solved: true, wrong: 0 }, { solved: false, wrong: 0 }]);
    const before = h.save.skills.sub.tasks;
    expect(await runTraining(h.g, 'sub')).toBe('closed');
    expect(h.save.skills.sub.tasks).toBe(before + 2);
    expect(h.stars).toEqual([]);
    expect(h.praised).toBe(0);
    expect(h.save.train).toBeUndefined();
  });

  it('mistakes take nothing: a session of wrong answers pays as a clean one', async () => {
    const h = host(Array.from({ length: TRAIN_TASKS }, () => ({ solved: true, wrong: 3 })));
    await runTraining(h.g, 'count');
    expect(h.stars).toEqual([10]);
  });

  it('past the paid sessions of the day: no star, the praise still', async () => {
    const h = host([]);
    for (let i = 0; i < TRAIN_PAID + 1; i++) await runTraining(h.g, 'count');
    expect(h.stars).toEqual([10, ...Array(TRAIN_PAID - 1).fill(1)]);
    expect(h.praised).toBe(TRAIN_PAID + 1);
  });
});

describe('what a paid session pays besides its star (LEARN-32)', () => {
  it('the customer\'s numbers: 4 tasks a session, 4 paid sessions a day', () => {
    expect(TRAIN_TASKS).toBe(4);
    expect(TRAIN_PAID).toBe(4);
  });

  it('the dots: before each task its number done, at the end all', async () => {
    const h = host([]), seen: string[] = [];
    await runTraining(h.g, 'add', { progress: (d, of) => seen.push(`${d}/${of}`) });
    expect(seen).toEqual(['0/4', '1/4', '2/4', '3/4', '4/4']);
  });

  it('played to its end: the find she took, BOARD_GIVES of it, one stroke drawn; the cat\'s word of the end left to the choice', async () => {
    const h = host([]), asked: (readonly CollectKind[])[] = [], said: boolean[] = [], drawn: boolean[] = [];
    await runTraining(h.g, 'add', { offer: ['acorn', 'feather', 'mushroom'], pick: async (k) => { asked.push(k); return 'feather'; }, said: (a) => { said.push(a); }, drawn: (w) => { drawn.push(w); } });
    expect(asked).toEqual([['acorn', 'feather', 'mushroom']]);
    expect(h.save.stash?.feather).toBe(BOARD_GIVES);
    expect(h.save.stash?.acorn).toBeUndefined();
    expect(h.save.train?.drawn).toBe(1);
    expect(drawn).toEqual([false]);
    expect(said).toEqual([]);
    expect(h.stars).toEqual([25]);
  });

  it('a day going on from yesterday: its word, then the choice', async () => {
    const h = host([]), said: boolean[] = [];
    h.save.train = { days: 1, last: '2000-01-01', paid: 1 };
    const t = new Date(); t.setDate(t.getDate() - 1);
    h.save.train.last = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    await runTraining(h.g, 'add', { offer: ['acorn'], pick: async () => 'acorn', said: (a) => { said.push(a); } });
    expect(said).toEqual([true]);
    expect(h.save.stash?.acorn).toBe(BOARD_GIVES);
  });

  it('the last stroke of a picture: whole, the star dust paid', async () => {
    const h = host([]), drawn: boolean[] = [];
    h.save.train = { days: 0, last: '', paid: 0, drawn: STROKES - 1 };
    await runTraining(h.g, 'add', { drawn: (w) => { drawn.push(w); } });
    expect(drawn).toEqual([true]);
    expect(h.save.train?.drawn).toBe(STROKES);
  });

  it('closed half way: no find, no stroke, nothing asked', async () => {
    const h = host([{ solved: true, wrong: 0 }, { solved: false, wrong: 0 }]);
    let asked = 0;
    await runTraining(h.g, 'add', { offer: ['acorn'], pick: async () => { asked++; return 'acorn'; } });
    expect(asked).toBe(0);
    expect(h.save.stash).toBeUndefined();
    expect(h.save.train?.drawn).toBeUndefined();
  });

  it('mistakes take nothing: a session of wrong answers gives the find and the stroke as a clean one', async () => {
    const h = host(Array.from({ length: TRAIN_TASKS }, () => ({ solved: true, wrong: 3 })));
    await runTraining(h.g, 'add', { offer: ['acorn'], pick: async () => 'acorn' });
    expect(h.save.stash?.acorn).toBe(BOARD_GIVES);
    expect(h.save.train?.drawn).toBe(1);
  });

  it('past the paid sessions: no choice, no stroke, the word of the end; the card knows before (trainPays)', async () => {
    const h = host([]);
    let asked = 0;
    const said: boolean[] = [];
    for (let i = 0; i < TRAIN_PAID; i++) await runTraining(h.g, 'add', { offer: ['acorn'], pick: async () => { asked++; return 'acorn'; } });
    expect(trainPays(h.save)).toBe(false);
    await runTraining(h.g, 'add', { offer: ['acorn'], pick: async () => { asked++; return 'acorn'; }, said: (a) => { said.push(a); } });
    expect(asked).toBe(TRAIN_PAID);
    expect(said).toEqual([false]);
    expect(h.save.stash?.acorn).toBe(BOARD_GIVES * TRAIN_PAID);
    expect(h.save.train?.drawn).toBe(TRAIN_PAID);
  });

  it('a new day keeps the strokes', () => {
    const s: Pick<Save, 'train'> = { train: { days: 1, last: '2026-11-26', paid: 4, drawn: 7 } };
    trainReward(s, '2026-11-27');
    expect(s.train).toEqual({ days: 2, last: '2026-11-27', paid: 1, drawn: 7 });
    trainReward(s, '2026-11-30');
    expect(s.train?.drawn).toBe(7);
  });
});

describe('the table of the board (the customer 2026-12-16: «цены на доске подходят, делай»): the price of the skill by its difficulty, +5 for the cat\'s advice, then 1', () => {
  it('the advised skill pays its price + 5 once a day, whatever came before; another first session pays its price; the rest 1', async () => {
    const day = dayKey(new Date());
    const h = host([]);
    h.save.homework = { advice: { day, skill: 'add' } };
    expect(sessionPay(h.save, 'add', day)).toBe(30);
    expect(sessionPay(h.save, 'sub', day)).toBe(25);
    expect(sessionPay(h.save, 'count', day)).toBe(10);
    await runTraining(h.g, 'sub');                       // another skill first: its price
    expect(sessionPay(h.save, 'sub', day)).toBe(1);
    expect(sessionPay(h.save, 'add', day)).toBe(30);     // the advice still waits
    await runTraining(h.g, 'add');
    h.save.homework = { ...h.save.homework, done: day };
    expect(sessionPay(h.save, 'add', day)).toBe(1);      // once done, the advised skill pays as any
    expect(h.stars).toEqual([25, 30]);
  });

  it('the prices: counting 10; comparing, rows, patterns, memory, sorting 15; adding, taking away, composing 25; the cat adds 5', () => {
    const day = '2026-12-16';
    for (const [k, v] of [['count', 10], ['compare', 15], ['series', 15], ['pattern', 15], ['memory', 15], ['classify', 15], ['add', 25], ['sub', 25], ['compose', 25]] as const) {
      expect(sessionPay({}, k, day), k).toBe(v);
      expect(sessionPay({ homework: { advice: { day, skill: k } } }, k, day), `${k} advised`).toBe(v + 5);
      expect(sessionPay({ train: { days: 1, last: day, paid: 1 } }, k, day), `${k} again`).toBe(1);
    }
  });

  it('a harder skill never costs less than an easier one, advised or not', () => {
    const day = '2026-12-16', EASY_TO_HARD = [['count'], ['compare', 'series', 'pattern', 'memory', 'classify'], ['add', 'sub', 'compose']] as const;
    for (const advised of [false, true]) for (let i = 0; i < EASY_TO_HARD.length - 1; i++) for (const easy of EASY_TO_HARD[i]) for (const hard of EASY_TO_HARD[i + 1]) {
      const pay = (k: string) => sessionPay({ homework: advised ? { advice: { day, skill: k } } : undefined }, k, day);
      expect(pay(hard), `${hard} vs ${easy}${advised ? ', advised' : ''}`).toBeGreaterThanOrEqual(pay(easy));
    }
    // an easy skill advised is not above a hard one not advised
    expect(sessionPay({ homework: { advice: { day, skill: 'count' } } }, 'count', day)).toBeLessThanOrEqual(sessionPay({}, 'add', day));
    for (const k of Object.keys(SKILL_PAY)) expect(skillPrice(k), k).toBeGreaterThan(BOARD_PAY.usual);
  });

  it('the number does not depend on mistakes', async () => {
    const h = host([]);
    h.save.homework = { advice: { day: dayKey(new Date()), skill: 'add' } };
    await runTraining(h.g, 'add');
    expect(h.stars).toEqual([30]);
  });
});
