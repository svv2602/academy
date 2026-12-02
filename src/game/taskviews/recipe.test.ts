// @vitest-environment happy-dom
/**
 * The recipe of the day (Season 2, step 3, part A; LEARN-39): the words of every find with their right endings; the
 * steps by the level of reading; a find out of turn is a mistake that spends nothing; solved, the cauldron brews exactly
 * the recipe and gives 3 ⭐, once a day; no recipe of the day when nothing can be brewed or its potion is full.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import type { Spoken } from '../../core/audio';
import { createRng } from '../../core/rng';
import { defaultSave, type Save } from '../../core/save';
import { RECIPE_WORDS, STEP_WORDS } from '../../s2/recipe-words';
import { SUBJECT_OF } from '../../s2/subjects';
import { setLang, type Key } from '../../ui/strings';
import { RECIPES, kindsOfRecipe } from '../cauldron';
import { COLLECT_KINDS, type CollectKind } from '../collections';
import { STOCK_MAX } from '../shop';
import { addToStash } from '../stash';
import { alsoOf, createPlanner } from '../planner';
import type { Game } from '../context';
import { brewRecipe, recipeOfDay, runRecipeTask, type RecipeDaySave } from '../recipe-day';
import { WRITTEN, recipe, recipeExample, stepsAt, writeOut } from '../tasks/recipe';
import { SKILL, cheatTask, showTask, type TaskHooks } from './panel';
import { WON_MAX_MS } from './fly';
import { SHAKE_MS } from './flow';
import { LINE_MS } from './recipe';

const MARKUP = '<div id="task" class="hidden"><button id="taskClose"></button>'
  + '<div id="taskStage" class="t-stage"></div><div id="taskOpts" class="t-opts"></div></div>';
beforeEach(() => { vi.useFakeTimers(); document.body.innerHTML = MARKUP; });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); document.body.innerHTML = ''; setLang('uk'); });

const stage = () => document.getElementById('taskStage')!;
const all = (sel: string) => [...stage().querySelectorAll<HTMLElement>(sel)];
const tap = (e: Element) => { e.dispatchEvent(new PointerEvent('pointerdown')); };
function listen() {
  const heard = { prompts: [] as Key[], hints: [] as Key[] };
  const quick = () => Promise.resolve() as Spoken;
  const hooks: TaskHooks = {
    prompt: (k) => { heard.prompts.push(k); }, number: () => {}, good: () => {}, wrong: quick,
    hint: (k) => { heard.hints.push(k); return quick(); },
  };
  return { hooks, heard };
}
const byId = (id: string) => RECIPES.find((r) => r.id === id)!;
const world = { quests: {}, final: false, starsTaken: [], flags: {}, pos: null };
/** A save with `worlds` open and the stash `stash`. */
function saveWith(worlds: string[], stash: Record<string, number>): Save {
  const s = defaultSave();
  s.worlds = Object.fromEntries(worlds.map((w) => [w, { ...world }]));
  for (const [k, n] of Object.entries(stash)) addToStash(s, k, n);
  return s;
}

describe('the words of a recipe (src/s2/recipe-words.ts)', () => {
  it('every kind of every recipe has its forms in both languages: one, and two when a recipe asks two of it', () => {
    expect(WRITTEN).toEqual(RECIPES);
    for (const r of RECIPES) {
      for (const k of kindsOfRecipe(r)) {
        const w = (RECIPE_WORDS as Record<string, { uk: Record<string, string>; ru: Record<string, string> }>)[k];
        expect(w, `${r.id}: ${k}`).toBeDefined();
        expect([w.uk[1], w.ru[1]].every(Boolean), `${r.id}: ${k}`).toBe(true);
        if (r.need[k] === 2) expect([w.uk[2], w.ru[2]].every(Boolean), `${r.id}: ${k} of two`).toBe(true);
      }
    }
    // the numbers in words, with the endings of their finds
    expect(RECIPE_WORDS.acorn.uk[2]).toBe('два жолуді');
    expect(RECIPE_WORDS.feather.uk[2]).toBe('дві пірʼїнки');
    expect(RECIPE_WORDS.feather.ru[2]).toBe('два пёрышка');
  });

  it('a recipe written out: a sentence a step, the words of the steps by their number', () => {
    const steps = [{ kind: 'acorn', n: 2, form: 2 }, { kind: 'feather', n: 1, form: 1 }] as const;
    expect(writeOut(steps, 'uk')).toEqual(['Спочатку — два жолуді.', 'Потім — одна пірʼїнка.']);
    expect(writeOut(steps, 'ru')).toEqual(['Сначала — два жёлудя.', 'Потом — одно пёрышко.']);
    for (const n of [2, 3, 4]) expect([STEP_WORDS.uk[n].length, STEP_WORDS.ru[n].length]).toEqual([n, n]);
  });
});

describe('the recipe of the day (recipe): the task', () => {
  it('trains reading and is reading; the order is noted for the series besides', () => {
    expect(SKILL.recipe).toBe('read');
    expect(SUBJECT_OF.recipe).toBe('read');
    expect(alsoOf(recipeExample(3, byId('jump'), createRng('a')))).toBe('series');
    expect([stepsAt(3), stepsAt(4), stepsAt(5)]).toEqual([2, 3, 4]);
  });

  it.each([3, 4, 5])('level %i: every recipe written out, its finds on the panel with one or two more; solved by its steps in order', (level) => {
    for (const r of RECIPES) {
      for (let i = 0; i < 40; i++) {
        const s = recipeExample(level, r, createRng(`${r.id}-${level}-${i}`)), b = s.body, where = `${r.id} ${level}/${i} ${JSON.stringify(b.steps)}`;
        expect(b.uk, where).toHaveLength(b.steps.length);
        expect(b.steps.reduce((a, p) => a + p.n, 0), where).toBe(kindsOfRecipe(r).reduce((a, k) => a + (r.need[k] ?? 0), 0));
        const mine = new Set(b.steps.map((p) => p.kind));
        expect(new Set(b.options).size, where).toBe(b.options.length);
        expect(b.options.length - mine.size, where).toBeGreaterThanOrEqual(1);
        expect(b.options.length - mine.size, where).toBeLessThanOrEqual(2);
        const st = recipe.start(s), outs = recipe.solution(s, st).map((j) => recipe.answer(s, st, j));
        expect(outs.at(-1), where).toBe('right');
        expect(outs.slice(0, -1).every((o) => o === 'step'), where).toBe(true);
      }
    }
  });

  it('a find out of turn is a mistake and moves nothing', () => {
    const s = recipeExample(4, byId('funny'), createRng('order'));
    const st = recipe.start(s), second = s.body.options.indexOf(s.body.steps[1].kind);
    expect(recipe.answer(s, st, second)).toBe('wrong');
    expect(st).toEqual({ step: 0, got: 0 });
  });
});

describe('the recipe of the day (recipe): on the panel', () => {
  it('the cat asks it; the recipe Ukrainian, with the Russian game a small caption; a find out of turn shakes and stays usable; in turn it goes into the pot', async () => {
    setLang('ru');
    const { hooks, heard } = listen();
    const s = recipeExample(3, byId('jump'), createRng('panel'));
    const done = showTask(s, hooks);
    expect(heard.prompts).toEqual(['q_recipe']);
    expect(all('.recipe-line').map((l) => l.textContent)).toEqual(s.body.uk);
    expect(stage().querySelector('.recipe-ru')!.textContent).toBe(s.body.ru.join(' '));
    const find = (k: string) => all('.recipe-find').find((e) => e.dataset.kind === k)!;
    const [first, second] = s.body.steps;
    tap(find(second.kind));
    vi.advanceTimersByTime(SHAKE_MS + 50);
    expect(find(second.kind).classList.contains('no')).toBe(false);
    for (const p of s.body.steps) for (let i = 0; i < p.n; i++) tap(find(p.kind));
    expect(all('.recipe-in')).toHaveLength(first.n + second.n);
    vi.advanceTimersByTime(WON_MAX_MS);
    expect(await done).toEqual({ solved: true, wrong: 1 });
  });

  it('the hint: rung 1 lights the sentences one by one; rung 2 "read it again, slowly", the numbers of the steps and the finds outlined; rung 3 the next find pulses', async () => {
    const { hooks, heard } = listen();
    const s = recipeExample(4, byId('funny'), createRng('hint'));
    void showTask(s, hooks);
    const extra = all('.recipe-find').find((e) => !s.body.steps.some((p) => p.kind === e.dataset.kind))!;
    tap(extra); await vi.advanceTimersByTimeAsync(SHAKE_MS + 50);
    expect(heard.hints).toEqual([]);
    expect(all('.recipe-line.lit')).toHaveLength(1);
    expect(stage().querySelector('.recipe-n, .outline, .pulse')).toBeNull();
    await vi.advanceTimersByTimeAsync(LINE_MS * 4);
    tap(extra); await vi.advanceTimersByTimeAsync(SHAKE_MS + 50);
    expect(heard.hints).toEqual(['h2_note']);
    expect(all('.recipe-n').map((e) => e.textContent)).toEqual(['1', '2', '3']);
    expect(all('.recipe-find.outline').map((e) => e.dataset.kind).sort()).toEqual(s.body.steps.map((p) => p.kind).sort());
    expect(stage().querySelector('.pulse')).toBeNull();
    tap(extra); await vi.advanceTimersByTimeAsync(SHAKE_MS + 50);
    expect(heard.hints).toEqual(['h2_note', 'h3_show']);
    expect(all('.pulse').map((e) => e.dataset.kind)).toEqual([s.body.steps[0].kind]);
  });
});

describe('the recipe of the day at the cauldron (src/game/recipe-day.ts)', () => {
  const DAY = '2026-12-02';

  it('none when nothing can be brewed, when its potion is full, or once brewed today; else the same recipe all day', () => {
    expect(recipeOfDay(saveWith(['fairy'], {}), DAY)).toBeNull();
    const s = saveWith(['fairy'], { acorn: 2, feather: 1 });
    const r = recipeOfDay(s, DAY)!;
    expect(r.id).toBe('jump');
    expect(recipeOfDay(s, DAY)).toBe(r);
    s.supplies = { jump: STOCK_MAX };
    expect(recipeOfDay(s, DAY)).toBeNull();
    s.supplies = {};
    (s as RecipeDaySave).recipeDay = DAY;
    expect(recipeOfDay(s, DAY)).toBeNull();
    expect(recipeOfDay(s, '2026-12-03')).toBe(r);
  });

  it('brewed: exactly the recipe from the stash, a fruit or a dew drop standing in as at the cauldron; one potion in the stock', () => {
    const s = saveWith(['fairy'], { acorn: 2, feather: 1, mushroom: 3 });
    expect(brewRecipe(s, byId('jump'))).toBe(true);
    expect(s.stash).toEqual({ mushroom: 3 });
    expect(s.supplies?.jump).toBe(1);
    const t = saveWith(['fairy'], { acorn: 1, dew: 1, feather: 1 });
    expect(brewRecipe(t, byId('jump'))).toBe(true);
    expect(t.stash).toEqual({});
    expect(brewRecipe(t, byId('jump'))).toBe(false);
  });

  it('as a task: solved - recorded to reading, brewed, 3 ⭐, the day marked; closed - nothing spent, nothing marked', async () => {
    const s = saveWith(['fairy'], { acorn: 2, feather: 1 }) as RecipeDaySave;
    const stars: number[] = [], { hooks } = listen();
    const g = {
      save: s, rng: createRng('g'), plan: createPlanner(s), hooksFor: () => hooks, task: (open: () => Promise<unknown>) => open(),
      addStars: (n: number) => { stars.push(n); }, above: () => new THREE.Vector3(), hero: { root: { position: new THREE.Vector3() } }, persist: () => {},
    } as unknown as Game;
    const closed = runRecipeTask(g, byId('jump'));
    // the finds more are of the worlds she has seen: here the fairies' and the Tree's, never a balloon of the sky
    const kinds = all('.recipe-find').map((e) => e.dataset.kind as CollectKind);
    expect(kinds.every((k) => ['fairy', 'hub'].includes(COLLECT_KINDS[k].world)), kinds.join()).toBe(true);
    (document.getElementById('taskClose') as HTMLButtonElement).click();
    expect((await closed).solved).toBe(false);
    expect([s.stash, s.recipeDay, stars]).toEqual([{ acorn: 2, feather: 1 }, undefined, []]);
    const done = runRecipeTask(g, byId('jump'));
    cheatTask();
    vi.advanceTimersByTime(WON_MAX_MS);
    expect((await done).solved).toBe(true);
    expect(stars).toEqual([3]);
    expect(s.stash).toEqual({});
    expect(s.supplies?.jump).toBe(1);
    expect(s.recipeDay).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(s.skills.read.tasks).toBe(1);
    expect(s.answers?.series?.at(-1)?.t).toBe('recipe');
  });
});

