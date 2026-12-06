// @vitest-environment happy-dom
/**
 * The stories of the funny word problems in the parents' report (LEARN-41, ./riddle-log.ts): each one played is noted at
 * the end of its panel task - solved, with its wrong answers and time, or closed with its cross - and nothing else of the
 * save moves by it (R44). The report names the last ones by their first words.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRng } from '../core/rng';
import type { Spoken } from '../core/audio';
import { RIDDLE_LOG_KEPT, defaultSave } from '../core/save';
import { generate } from '../game/tasks/index';
import { riddleExample } from '../game/tasks/riddle';
import { jobOf } from '../game/tasks/jobs';
import { cheatTask, showTask, type TaskHooks } from '../game/taskviews/panel';
import { TALES } from './riddle-tales';
import { noteRiddle, noteSolved, riddleEnded, riddleRows, riddleTitle } from './riddle-log';

const MARKUP = '<div id="task" class="hidden"><button id="taskClose"></button>'
  + '<div id="taskStage" class="t-stage"></div><div id="taskOpts" class="t-opts"></div></div>';
const realTimeout = setTimeout;
const breathe = () => new Promise<void>((resolve) => { realTimeout(resolve, 0); });
const tale = (id: string) => TALES.find((t) => t.id === id)!;

describe('a story played is noted for the report', () => {
  it('solved: its story, day, wrong answers and ms; closed: marked so, with no time', () => {
    const s: { riddleLog?: ReturnType<typeof defaultSave>['riddleLog'] } = {};
    noteRiddle(s, 'king_hats', { solved: true, wrong: 0 }, 8421.6, '2026-12-06');
    noteRiddle(s, 'owlets_eyes', { solved: true, wrong: 3 }, 30000, '2026-12-06');
    noteRiddle(s, 'cat_sleep', { solved: false, wrong: 1 }, 5000, '2026-12-07');
    expect(s.riddleLog).toEqual([
      { id: 'king_hats', d: '2026-12-06', w: 0, ms: 8422 },
      { id: 'owlets_eyes', d: '2026-12-06', w: 3, ms: 30000 },
      { id: 'cat_sleep', d: '2026-12-07', w: 1, x: 1 },
    ]);
  });

  it(`keeps the last ${RIDDLE_LOG_KEPT}, the oldest going first`, () => {
    const s: Parameters<typeof noteRiddle>[0] = {};
    for (let i = 0; i < RIDDLE_LOG_KEPT + 3; i++) noteRiddle(s, TALES[i % TALES.length].id, { solved: true, wrong: i % 2 }, i, '2026-12-06');
    expect(s.riddleLog).toHaveLength(RIDDLE_LOG_KEPT);
    expect(s.riddleLog![0].ms).toBe(3);
  });

  it('a story solved lies in the book, counted, in the order first solved; one closed does not (PLAY-63)', () => {
    const s: Parameters<typeof riddleEnded>[0] = {};
    riddleEnded(s, riddleExample(1, tale('king_hats'), createRng('a')), { solved: true, wrong: 0 }, 1000);
    riddleEnded(s, riddleExample(3, tale('owlets_eyes'), createRng('b')), { solved: false, wrong: 1 });
    riddleEnded(s, riddleExample(3, tale('owlets_eyes'), createRng('c')), { solved: true, wrong: 2 }, 9000);
    noteSolved(s, 'king_hats');
    expect(s.riddlesSolved).toEqual({ king_hats: 2, owlets_eyes: 1 });
    expect(Object.keys(s.riddlesSolved!)).toEqual(['king_hats', 'owlets_eyes']);
  });

  it('a task of another kind is not noted', () => {
    const s: Parameters<typeof noteRiddle>[0] = {};
    riddleEnded(s, generate('add', 2, createRng('x')), { solved: true, wrong: 0 }, 1000);
    expect(s).toEqual({});
  });

  it('an order of the building (LEARN-45) is no story: not in the report, not in the book, solved or closed', () => {
    const s: Parameters<typeof noteRiddle>[0] & { riddlesSolved?: Record<string, number> } = {};
    for (const solved of [true, false]) riddleEnded(s, jobOf(4, createRng('x')), { solved, wrong: 1 }, 1000);
    expect(s).toEqual({});
  });

  it('a story closed moves nothing but its line of the log: no level, star, answer or ring of the last tasks (R44)', () => {
    const s = defaultSave(), before = JSON.parse(JSON.stringify(s));
    riddleEnded(s, riddleExample(3, tale('owlets_eyes'), createRng('r44')), { solved: false, wrong: 2 });
    const { riddleLog, ...rest } = s;
    expect(rest).toEqual(before);
    expect(riddleLog).toEqual([{ id: 'owlets_eyes', d: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), w: 2, x: 1 }]);
  });
});

describe('the panel tells its end (TaskHooks.ended)', () => {
  beforeEach(() => { vi.useFakeTimers(); document.body.innerHTML = MARKUP; });
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); document.body.innerHTML = ''; });
  const hooks = (ended: TaskHooks['ended']): TaskHooks => ({
    prompt: () => {}, number: () => {}, good: () => {}, ended,
    wrong: () => Promise.resolve() as Spoken, hint: () => Promise.resolve() as Spoken,
  });

  it('closed with its cross: the story, not solved, no time; solved: solved, with the time of its answer', async () => {
    const spec = riddleExample(2, tale('king_hats'), createRng('end'));
    const ends: [string, boolean, number | undefined][] = [];
    const ended: TaskHooks['ended'] = (sp, res, ms) => { ends.push([sp.type === 'riddle' ? sp.body.id : sp.type, res.solved, ms]); };
    const closed = showTask(spec, hooks(ended));
    document.getElementById('taskClose')!.click();
    expect((await closed).solved).toBe(false);
    expect(ends).toEqual([['king_hats', false, undefined]]);

    const solved = showTask(spec, hooks(ended));
    await breathe();
    cheatTask();
    await vi.runAllTimersAsync();
    expect((await solved).solved).toBe(true);
    expect(ends).toHaveLength(2);
    expect(ends[1].slice(0, 2)).toEqual(['king_hats', true]);
  });
});

describe('the report names the last stories', () => {
  it('a story by its first words, up to the first number to draw, then «…»; one struck out has no name', () => {
    expect(riddleTitle('pastila_cakes', 'uk')).toBe('Фея Пастила спекла для…');
    expect(riddleTitle('pastila_cakes', 'ru')).toBe('Фея Пастила испекла для…');
    expect(riddleTitle('shustrik_nuts', 'uk')).toBe('Шустрик сховав…');
    expect(riddleTitle('not_a_story', 'uk')).toBeNull();
    for (const t of TALES) for (const lang of ['uk', 'ru'] as const) {
      const title = riddleTitle(t.id, lang)!;
      expect(title, `${t.id} ${lang}`).toMatch(/^[^{}]+…$/);
      expect(title.split(' ').length, `${t.id} ${lang}`).toBeLessThanOrEqual(4);
    }
  });

  it('the newest first, five at most: at the first try, at the try it took, closed; a story struck out left out', () => {
    const s: Parameters<typeof noteRiddle>[0] = {};
    const day = '2026-12-06';
    noteRiddle(s, 'king_hats', { solved: true, wrong: 0 }, 1, day);
    noteRiddle(s, 'gone_story', { solved: true, wrong: 0 }, 1, day);
    noteRiddle(s, 'owlets_eyes', { solved: true, wrong: 3 }, 1, day);
    noteRiddle(s, 'cat_sleep', { solved: false, wrong: 0 }, 1, day);
    expect(riddleRows(s, 'uk')).toEqual([
      { id: 'cat_sleep', title: riddleTitle('cat_sleep', 'uk'), mark: 'closed' },
      { id: 'owlets_eyes', title: riddleTitle('owlets_eyes', 'uk'), mark: { try: 4 } },
      { id: 'king_hats', title: riddleTitle('king_hats', 'uk'), mark: 'first' },
    ]);
    for (let i = 0; i < 7; i++) noteRiddle(s, 'king_hats', { solved: true, wrong: 1 }, 1, day);
    expect(riddleRows(s, 'ru')).toHaveLength(5);
    expect(riddleRows({}, 'uk')).toEqual([]);
  });
});
