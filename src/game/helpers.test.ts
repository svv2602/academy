// @vitest-environment happy-dom
/**
 * The help of a task (src/game/helpers.ts): the helpers of the shop (decision of 2026-11-19) and the free hint
 * «Підкажи» (the customer's word of 2026-12-01) - the stock and the count of the week, the level that does not grow for
 * a task solved with help, and the buttons on the panel: the hint's first rung, the owl's second rung at once and the
 * abacus's ten frames, only where they give something.
 */
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Spoken } from '../core/audio';
import { defaultSave, type Save } from '../core/save';
import type { SpokenKey } from '../ui/strings';
import { HELP_IDS, helpsOfWeek, noteHint, takeHelper, taskHelpers } from './helpers';
import { buy, stock } from './shop';
import { LEVELS, recordDare, recordTask } from './skills';
import { generate, type TaskSpec } from './tasks/index';
import { createRng } from '../core/rng';
import { abacusHelps, answerOf, hintFits, showTask, type TaskHooks } from './taskviews/panel';

const DAY = 24 * 3600 * 1000;
const NOW = new Date(2026, 10, 19, 12).getTime();
let s: Save;
beforeEach(() => { s = defaultSave(); });

describe('the stock and the count of the week', () => {
  it('bought in the shop: owl 15, abacus 20, one more in the stock each time', () => {
    s.stars = 35;
    expect([buy(s, 'owl'), buy(s, 'abacus'), s.stars, stock(s, 'owl'), stock(s, 'abacus')]).toEqual([true, true, 0, 1, 1]);
  });

  it('taken: one less in the stock, one more on today; none left - nothing changes', () => {
    s.supplies = { owl: 2 };
    expect(takeHelper(s, 'owl', NOW)).toBe(true);
    expect(takeHelper(s, 'owl', NOW)).toBe(true);
    expect(takeHelper(s, 'owl', NOW)).toBe(false);
    expect(takeHelper(s, 'abacus', NOW)).toBe(false);
    expect([stock(s, 'owl'), s.helps]).toEqual([0, { '2026-11-19': { owl: 2 } }]);
  });

  it('the week: the last seven days with today; older days are dropped when one is taken', () => {
    s.helps = { '2026-11-12': { owl: 5 }, '2026-11-13': { owl: 1, abacus: 2 }, '2026-11-19': { abacus: 1 }, '2026-11-25': { owl: 9 } };
    expect(helpsOfWeek(s, NOW)).toEqual({ hint: 0, owl: 1, abacus: 3 });
    s.supplies = { owl: 1 };
    takeHelper(s, 'owl', NOW + DAY);
    expect(Object.keys(s.helps!).sort()).toEqual(['2026-11-19', '2026-11-20']);
    expect(helpsOfWeek(s, NOW + DAY)).toEqual({ hint: 0, owl: 1, abacus: 1 });
  });

  it('the free hint: counted on its day beside the helpers, nothing spent; older days are dropped as one is asked for', () => {
    expect(HELP_IDS).toEqual(['hint', 'owl', 'abacus']);
    s.helps = { '2026-11-12': { hint: 4, owl: 5 }, '2026-11-19': { abacus: 1 } };
    s.supplies = { owl: 1 };
    noteHint(s, NOW); noteHint(s, NOW); noteHint(s, NOW + DAY);
    expect(s.helps).toEqual({ '2026-11-19': { abacus: 1, hint: 2 }, '2026-11-20': { hint: 1 } });
    expect(helpsOfWeek(s, NOW + DAY)).toEqual({ hint: 3, owl: 0, abacus: 1 });
    expect(s.supplies).toEqual({ owl: 1 });
    // an older save: no count of hints - none
    expect(helpsOfWeek({ helps: { '2026-11-19': { owl: 2 } } }, NOW).hint).toBe(0);
    expect(helpsOfWeek({}, NOW)).toEqual({ hint: 0, owl: 0, abacus: 0 });
  });

  it('the hooks of a game store the save after each one taken', () => {
    s.supplies = { abacus: 1 };
    const persist = vi.fn();
    const h = taskHelpers(s, persist);
    expect([h.has('abacus'), h.has('owl')]).toEqual([true, false]);
    expect(h.use('abacus')).toBe(true);
    expect(h.use('abacus')).toBe(false);
    expect(persist).toHaveBeenCalledTimes(1);
    h.hint!();
    expect(persist).toHaveBeenCalledTimes(2);
    expect(Object.values(s.helps!)[0]).toEqual({ abacus: 1, hint: 1 });
  });
});

describe('a task solved with a helper raises no level and is no clean solve (recordTask, helped)', () => {
  it('two clean solves raise the level; with a helper the run starts again, no error, no first-try solve', () => {
    const k = s.skills.add, level = k.level;
    k.settled = true;                              // the fast climb of the skill is over: the rule of the card (LEARN-15)
    recordTask(s, 'add', 0);
    recordTask(s, 'add', 0, true);
    expect([k.level, k.streak, k.errors, k.first, k.tasks, s.clean?.run]).toEqual([level, 0, 0, 1, 2, 0]);
    recordTask(s, 'add', 0);
    recordTask(s, 'add', 0);
    expect(k.level).toBe(level + 1);
  });

  it('in the fast climb a clean solve raises the level at once; one with a helper does not, and the climb goes on', () => {
    const k = s.skills.add, level = k.level;
    recordTask(s, 'add', 0);
    expect(k.level).toBe(level + 1);
    recordTask(s, 'add', 0, true);
    expect([k.level, k.streak, k.errors, k.first, k.tasks, s.clean?.run]).toEqual([level + 1, 0, 0, 1, 2, 0]);
    expect(k).not.toHaveProperty('settled');
    recordTask(s, 'add', 0);
    expect(k.level).toBe(level + 2);
  });

  it('with a helper and mistakes the rule is the usual one: three mistakes step the level down', () => {
    s.skills.add.level = 3;
    recordTask(s, 'add', 3, true);
    expect([s.skills.add.level, s.skills.add.errors]).toEqual([2, 3]);
  });
});

describe('a task solved with the free hint alone (recordTask, `note.hint`)', () => {
  const HINTED = { type: 'add', ms: 100_000, hint: true };
  it('raises no level and is no first-try solve, as with a helper - but the run of the achievement goes on', () => {
    for (const settled of [true, false]) {
      s = defaultSave();
      const k = s.skills.add, level = k.level;
      if (settled) k.settled = true;
      recordTask(s, 'add', 0, false, { type: 'add', ms: 4000 }); recordTask(s, 'add', 0, false, { type: 'add', ms: 4000 });
      const was = k.level;
      expect(was).toBe(settled ? level + 1 : level + 2);
      recordTask(s, 'add', 0, true, HINTED);
      expect([k.level, k.streak, k.errors, k.first, k.tasks], String(settled)).toEqual([was, 0, 0, 2, 3]);
      expect(s.clean).toEqual({ run: 3, best: 3 });
      // not judged by the time, however long it took: no mark, no long answer counted
      expect(s.answers!.add[2]).toEqual({ t: 'add', ok: 0, ms: 100_000, d: s.answers!.add[2].d });
      expect(k).not.toHaveProperty('slow');
      // the same with the owl or the abacus: the run of the achievement ends
      recordTask(s, 'add', 0, true, { type: 'add', ms: 4000 });
      expect(s.clean).toEqual({ run: 0, best: 3 });
    }
  });

  it('with a mistake the run ends, hint or no hint; a flag without help is nothing', () => {
    recordTask(s, 'add', 0); recordTask(s, 'add', 1, true, HINTED);
    expect(s.clean).toEqual({ run: 0, best: 1 });
    // the same in a task in breadth and in «А складніше зможеш?»
    for (const play of [(x: Save) => recordTask(x, 'add', 1, true, { type: 'sum3', ms: 9000, hint: true }), (x: Save) => recordDare(x, 'add', 2, 1, true, HINTED)]) {
      const w = defaultSave();
      recordTask(w, 'add', 0);
      play(w);
      expect(w.clean).toEqual({ run: 0, best: 1 });
    }
    const plain = defaultSave(), flagged = defaultSave();
    recordTask(plain, 'add', 0, false, { type: 'add', ms: 4000 }); recordTask(flagged, 'add', 0, false, { type: 'add', ms: 4000, hint: true });
    expect(flagged.skills.add).toEqual(plain.skills.add);
  });

  it('a task in breadth and «А складніше зможеш?» with the hint: counted, nothing moved, the run of the achievement goes on', () => {
    Object.assign(s.skills.add, { level: LEVELS.add[1], streak: 2, settled: true });   // the top level (LEARN-44: 8)
    recordTask(s, 'add', 0); 
    recordTask(s, 'add', 0, true, { type: 'sum3', ms: 9000, hint: true });
    expect(s.clean).toEqual({ run: 2, best: 2 });
    expect(s.skills.add).toMatchObject({ level: LEVELS.add[1], streak: 3, first: 1 });
    recordTask(s, 'add', 0, true, { type: 'sum3', ms: 9000 });
    expect(s.clean).toEqual({ run: 0, best: 2 });
    const d = defaultSave();
    d.skills.add.settled = true;
    recordDare(d, 'add', 2, 0, true, { type: 'add', ms: 9000, hint: true });
    expect([d.skills.add.level, d.skills.add.first, d.clean]).toEqual([1, 0, { run: 1, best: 1 }]);
    recordDare(d, 'add', 2, 0, true, { type: 'add', ms: 9000 });
    expect(d.clean).toEqual({ run: 0, best: 1 });
  });
});

// ---------- the buttons on the panel ----------
const MARKUP = '<div id="task" class="hidden"><div class="t-card"><button id="taskClose"></button>'
  + '<div id="taskStage" class="t-stage"></div><div id="taskOpts" class="t-opts"></div></div></div>';
const realTimeout = setTimeout;
const breathe = () => new Promise<void>((resolve) => { realTimeout(resolve, 0); });
const $ = (sel: string) => document.querySelector<HTMLElement>(sel);
const tap = (e: HTMLElement) => { e.dispatchEvent(new PointerEvent('pointerdown')); };

/** `lines`: the ends of the hint lines by hand (the test lets each one end); without it every line ends at once. */
function hooksWith(stockOf: Record<string, number>, lines?: (() => void)[]) {
  const heard = { hints: [] as SpokenKey[], used: [] as string[], asked: 0 };
  const hooks: TaskHooks = {
    prompt: () => {}, number: () => {}, good: () => {},
    wrong: () => Promise.resolve() as Spoken,
    hint: (k) => { heard.hints.push(k); return (lines ? new Promise<void>((end) => { lines.push(end); }) : Promise.resolve()) as Spoken; },
    helpers: {
      has: (id) => (stockOf[id] ?? 0) > 0,
      use: (id) => { if (!((stockOf[id] ?? 0) > 0)) return false; stockOf[id]--; heard.used.push(id); return true; },
      hint: () => { heard.asked++; },
    },
  };
  return { hooks, heard };
}
type Kind = 'count' | 'add' | 'sub' | 'compare' | 'missing' | 'signs' | 'pattern' | 'pairs' | 'puzzle' | 'en_tap';
const spec = (type: Kind, level: number) => generate(type, level, createRng('helpers')) as TaskSpec;
const sum = () => { const b = spec('add', 2).body as { a: number; b: number }; return String(b.a + b.b); };
const option = (right: boolean) => [...document.querySelectorAll<HTMLElement>('.opt')].find((o) => !o.classList.contains('no') && (o.textContent === sum()) === right)!;
const ids = () => [...document.querySelectorAll<HTMLElement>('.t-helps > *')].map((b) => b.id);

describe('the helper buttons of the panel', () => {
  beforeEach(() => { vi.useFakeTimers(); document.body.innerHTML = MARKUP; });
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); document.body.innerHTML = ''; });

  it('without a stock only the free hint; the abacus only where the things are not in ten frames yet', () => {
    void showTask(spec('add', 2), hooksWith({}).hooks);
    expect(ids()).toEqual(['taskHint']);
    for (const [t, l, helps] of [['count', 2, true], ['add', 3, true], ['add', 4, false], ['sub', 5, false], ['compare', 2, false], ['pattern', 2, false], ['signs', 3, true]] as const) {
      expect(abacusHelps(spec(t, l)), `${t} ${l}`).toBe(helps);
      document.body.innerHTML = MARKUP;
      void showTask(spec(t, l), hooksWith({ abacus: 1 }).hooks);
      expect(!!$('#taskAbacus'), `${t} ${l}`).toBe(helps);
      expect(!!$('#taskHint'), `${t} ${l}`).toBe(true);
    }
  });

  it('the free hint stands where the task has a hint, and nowhere else: not on a task without one, not without the game\'s helpers', () => {
    for (const t of ['pairs', 'puzzle'] as const) {
      expect(spec(t, 1).hint, t).toBeNull();
      document.body.innerHTML = MARKUP;
      void showTask(spec(t, 1), hooksWith({ owl: 1 }).hooks);
      expect($('.t-helps'), t).toBeNull();                              // no hint - no owl either, as before
    }
    const some = { hint: { key: () => null, show: () => {} } };
    expect([hintFits({ hint: null }), hintFits(some), hintFits(some, false)]).toEqual([false, true, true]);
    expect([hintFits(some, true), hintFits({ hint: null }, true)]).toEqual([false, false]);   // the task says its way itself
    document.body.innerHTML = MARKUP;
    const { hooks } = hooksWith({});
    delete hooks.helpers;
    void showTask(spec('add', 2), hooks);
    expect($('.t-helps')).toBeNull();
  });

  it('the free hint: the first rung at once, nothing spent, counted once; the first mistake then goes on with the second rung', async () => {
    const { hooks, heard } = hooksWith({ owl: 1 });
    const done = showTask(spec('add', 2), hooks);
    expect(ids()).toEqual(['taskHint', 'taskOwl']);
    tap($('#taskHint')!);
    await breathe();
    // the condition read (2026-12-11): its numbers and key words lit in the place of the first rung, the cat's «read again»
    expect([heard.asked, heard.used, heard.hints]).toEqual([1, [], ['h2_note']]);
    expect(ids()).toEqual(['taskOwl']);                                  // the owl has more to give
    expect([...document.querySelectorAll('#taskCond mark')].map((m) => m.textContent)).toEqual([...$('#taskCond')!.textContent!.matchAll(/\d+|\+/g)].map((m) => m[0]));
    expect(document.querySelector('#taskStage .pulse, #taskOpts .pulse, #taskStage .hit')).toBeNull();   // nothing shown on the stage
    tap(option(false));
    expect($('.t-helps')).toBeNull();
    await vi.advanceTimersByTimeAsync(1000); await breathe();
    expect(heard.hints).toEqual(['h2_note', 'h_count']);
    expect($('#taskStage')!.dataset.shown).toBe('2');
    tap(option(true));
    await vi.advanceTimersByTimeAsync(1200);
    const res = await done;
    expect(res).toEqual({ solved: true, wrong: 1, helped: true });
    expect(answerOf(res).hint).toBe(true);                               // no helper of the shop was taken
  });

  it('solved with the free hint and no mistake: helped, and the panel says the hint was the only help', async () => {
    const done = showTask(spec('add', 2), hooksWith({}).hooks);
    tap($('#taskHint')!);
    expect($('.t-helps')).toBeNull();
    tap(option(true));
    await vi.advanceTimersByTimeAsync(1200);
    const res = await done;
    expect(res).toEqual({ solved: true, wrong: 0, helped: true });
    expect(answerOf(res)).toMatchObject({ type: 'add', hint: true });
    // without it: not helped, no flag
    document.body.innerHTML = MARKUP;
    const plain = showTask(spec('add', 2), hooksWith({}).hooks);
    tap(option(true));
    await vi.advanceTimersByTimeAsync(1200);
    expect(await plain).toEqual({ solved: true, wrong: 0 });
    expect(answerOf(await plain)).not.toHaveProperty('hint');
  });

  it('the owl: the second rung at once - its line, then the solution shown; spent once; the first mistake then goes on with the third rung', async () => {
    const { hooks, heard } = hooksWith({ owl: 2 });
    const done = showTask(spec('add', 2), hooks);
    tap($('#taskOwl')!);
    await breathe();
    expect([heard.used, heard.hints, heard.asked]).toEqual([['owl'], ['h_count'], 0]);
    expect($('.t-helps')).toBeNull();                                    // the free hint has nothing to add after it
    expect($('#taskStage')!.dataset.shown).toBe('2');
    expect(document.querySelector('#taskStage .pulse, #taskOpts .pulse')).toBeNull();   // the solution together, the answer not lit
    tap(option(false));
    await vi.advanceTimersByTimeAsync(1000); await breathe();
    expect(heard.hints).toEqual(['h_count', 'h3_show']);
    expect($('#taskStage')!.dataset.shown).toBe('3');
    tap(option(true));
    await vi.advanceTimersByTimeAsync(1200);
    const res = await done;
    expect(res).toEqual({ solved: true, wrong: 1, helped: true });
    expect(answerOf(res)).not.toHaveProperty('hint');                    // a helper of the shop
  });

  it('the owl after the free hint: the second rung; asked while the hint\'s line still sounds, only the owl\'s rung is shown, and at its own end', async () => {
    const lines: (() => void)[] = [];
    const { hooks, heard } = hooksWith({ owl: 1 }, lines);
    const done = showTask(spec('add', 2), hooks);
    tap($('#taskHint')!);
    tap($('#taskOwl')!);
    expect([heard.hints, heard.asked, heard.used]).toEqual([['h2_note', 'h_count'], 1, ['owl']]);
    lines[0]();                                                          // the hint's line is cut off: it settles
    await breathe();
    expect($('#taskStage')!.dataset.shown).toBeUndefined();
    lines[1]();
    await breathe();
    expect($('#taskStage')!.dataset.shown).toBe('2');
    tap(option(true));
    await vi.advanceTimersByTimeAsync(1200);
    const res = await done;
    expect(res).toEqual({ solved: true, wrong: 0, helped: true });
    expect(answerOf(res)).not.toHaveProperty('hint');
  });

  it('a condition with nothing to light (counting: «Скільки тут яблук?»): the free hint gives the first rung, as before', async () => {
    const { hooks, heard } = hooksWith({});
    const count = spec('count', 2);
    void showTask(count, hooks);
    tap($('#taskHint')!);
    await breathe();
    expect(heard.hints).toEqual([count.hint!.rungs[0].key]);
    expect($('#taskCond')!.classList.contains('lit')).toBe(false);
    expect($('#taskStage')!.dataset.shown).toBe('1');
  });

  it('a rung of no line (as the English tasks have): the free hint shows its steps at once and says nothing', async () => {
    const { hooks, heard } = hooksWith({});
    expect(spec('en_tap', 1).hint!.rungs[0].key).toBeNull();
    // the same shape on a task of numbers: the first rung has no line and counts the things aloud
    const add = spec('add', 2);
    // (its prompt no question of a task: no condition to light, the free hint gives the first rung)
    const silent = { ...add, prompt: 'npc_next', cond: undefined, hint: { rungs: [{ key: null, steps: add.hint!.rungs[1].steps }, add.hint!.rungs[1], add.hint!.rungs[2]] } } as TaskSpec;
    void showTask(silent, hooks);
    tap($('#taskHint')!);
    await breathe();
    expect([heard.hints, heard.asked]).toEqual([[], 1]);
    expect($('#taskStage')!.dataset.shown).toBe('1');
    expect(document.querySelector('#taskStage .hit')).not.toBeNull();
  });

  it('a mistake before they were asked takes the free hint and the owl away, the abacus stays: the hint is on its way already', async () => {
    const { hooks, heard } = hooksWith({ owl: 1, abacus: 1 });
    void showTask(spec('count', 2), hooks);
    expect(ids()).toEqual(['taskHint', 'taskOwl', 'taskAbacus']);
    const n = (spec('count', 2).body as { n: number }).n;
    tap([...document.querySelectorAll<HTMLElement>('.opt')].find((o) => o.textContent !== String(n))!);
    expect(ids()).toEqual(['taskAbacus']);
    expect([heard.used, heard.asked]).toEqual([[], 0]);
  });

  it('the abacus: the task drawn again with its things in ten frames, spent once; solved without it - not helped', async () => {
    const { hooks, heard } = hooksWith({ abacus: 1 });
    const done = showTask(spec('count', 2), hooks);
    expect($('#taskStage')!.querySelector('.tens')).toBeNull();
    tap($('#taskAbacus')!);
    expect(heard.used).toEqual(['abacus']);
    expect($('#taskStage')!.querySelector('.tens .tf')).not.toBeNull();
    expect($('#taskAbacus')).toBeNull();
    const n = (spec('count', 2).body as { n: number }).n;
    tap([...document.querySelectorAll<HTMLElement>('.opt')].find((o) => o.textContent === String(n))!);
    await vi.advanceTimersByTimeAsync(1200);
    expect(await done).toEqual({ solved: true, wrong: 0, helped: true });
    document.body.innerHTML = MARKUP;
    const plain = showTask(spec('count', 2), hooksWith({ abacus: 1 }).hooks);
    tap([...document.querySelectorAll<HTMLElement>('.opt')].find((o) => o.textContent === String(n))!);
    await vi.advanceTimersByTimeAsync(1200);
    expect(await plain).toEqual({ solved: true, wrong: 0 });   // not helped: the result as it always was
  });
});

describe('the place of the buttons of help (src/style.css)', () => {
  // read from the disk: the test runner does not load style sheets
  const CSS = readFileSync('src/style.css', 'utf8');

  // The free hint stands on every task: a button that reached into the stage lay over the first thing of a row on a
  // phone held upright (the gate of 2026-12-01). The buttons end where the stage begins - the panel's top padding.
  it('they end at the top of the stage, whatever is drawn there: their bottom is the panel\'s top padding, on a low window too', () => {
    expect(/\.t-card \{[^}]*padding: (\d+)px/.exec(CSS)?.[1]).toBe('14');
    expect(/\.t-helps \{[^}]*bottom: calc\(100% - (\d+)px\)/.exec(CSS)?.[1]).toBe('14');
    expect(/@media \(max-height: 480px\) \{\s*\.t-card \{ padding: (\d+)px/.exec(CSS)?.[1]).toBe('8');
    expect(/@media \(max-height: 480px\) \{ \.t-helps \{ bottom: calc\(100% - (\d+)px\); \} \}/.exec(CSS)?.[1]).toBe('8');
    expect(CSS).not.toMatch(/\.t-helps \{[^}]*\btop:/);
  });
});

describe('the wiring: every task a character gives records whether a helper was taken (src/game/dialogue.ts)', () => {
  const DIALOGUE = (import.meta.glob('./dialogue.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)['./dialogue.ts'];
  it('each recordTask of a solved task passes `res.helped`', () => {
    // the fifth argument - the type and time of the answer for the parents' report (src/game/answers.ts)
    const calls = DIALOGUE.match(/recordTask\(save, skill, res\.wrong, [^,]+,/g) ?? [];
    expect(calls.length).toBeGreaterThanOrEqual(2);
    for (const c of calls) expect(c).toBe('recordTask(save, skill, res.wrong, res.helped === true,');
    expect(DIALOGUE.match(/recordTask\(/g)).toHaveLength(calls.length);
  });

  // The free hint stands on every task of the panel, so every place that records one must pass the help on - with a
  // `false` written in, a task solved with the hint would raise the level.
  const SOURCES = import.meta.glob(['../**/*.ts', '!../**/*.test.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
  it('no recordTask or recordDare of the game passes a `false` for the help when it has the panel\'s answer', () => {
    const bad = Object.entries(SOURCES).flatMap(([file, text]) => (text.match(/record(?:Task|Dare)\([^;\n]*?,\s*false,\s*(?:\{[^;\n]*)?answerOf\(/g) ?? []).map((m) => `${file}: ${m}`));
    expect(Object.keys(SOURCES).length).toBeGreaterThan(100);
    expect(bad).toEqual([]);
  });
});
