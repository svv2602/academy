// @vitest-environment happy-dom
/**
 * The funny word problem of the day (PLAY-63, ./riddle-day.ts): once a day, in the hub and the first world, on a calm
 * screen; ✕ or a problem closed puts it off to tomorrow, solved it gives its stars once; a clock turned back gives no
 * second one; the story and its numbers are the day's, the same all day.
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../core/voice', async (orig) => ({ ...(await orig<typeof import('../core/voice')>()), speaking: () => false }));
import { defaultSave, type Save } from '../core/save';
import { holdCards } from '../ui/choice-card';
import { TALES } from '../s3/riddle-tales';
import type { Game } from './context';
import { RIDDLE_DAY_STARS, RIDDLE_DAY_WAIT_S, installRiddleDay, onRiddleSolved, problemOfDay, riddleDayDue, riddleDayState, storyOfDay } from './riddle-day';
import { talesFor } from './tasks/riddle';
import type { TaskResult } from './taskviews/panel';

const DAY = '2026-12-07';

describe('which day is due', () => {
  it('none yet, or a day before - due; the day ended either way - not; a day later than today (the clock back) - not', () => {
    expect(riddleDayDue({}, DAY)).toBe(true);
    expect(riddleDayDue({ riddleDay: { day: DAY, id: 'king_hats' } }, DAY)).toBe(true);          // offered, not ended
    expect(riddleDayDue({ riddleDay: { day: DAY, id: 'king_hats', end: 'solved' } }, DAY)).toBe(false);
    expect(riddleDayDue({ riddleDay: { day: DAY, id: 'king_hats', end: 'later' } }, DAY)).toBe(false);
    expect(riddleDayDue({ riddleDay: { day: '2026-12-06', id: 'king_hats', end: 'solved' } }, DAY)).toBe(true);
    expect(riddleDayDue({ riddleDay: { day: '2026-12-08', id: 'king_hats', end: 'solved' } }, DAY)).toBe(false);
    expect(riddleDayDue({ riddleDay: { day: '2026-12-08', id: 'king_hats' } }, DAY)).toBe(false);
  });
});

describe('the story of the day', () => {
  it('the same all day, story and numbers; another day may bring another one', () => {
    const s = defaultSave();
    s.skills.add.level = s.skills.sub.level = 5;                 // her sums to 20: every story of the level can be told
    expect(storyOfDay(s, DAY).id).toBe(storyOfDay(s, DAY).id);
    expect(JSON.stringify(problemOfDay(s, DAY))).toBe(JSON.stringify(problemOfDay(s, DAY)));
    const days = Array.from({ length: 14 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`);
    expect(new Set(days.map((d) => storyOfDay(s, d).id)).size).toBeGreaterThan(3);
  });

  it('of her level of «Задачі»; one played lately is left out while there are others; the one offered stays the day\'s', () => {
    const s = defaultSave();
    const lvl1 = new Set(talesFor(1).map((x) => x.id));
    expect(lvl1.has(storyOfDay(s, DAY).id)).toBe(true);
    const was = storyOfDay(s, DAY).id;
    s.riddleLog = [{ id: was, d: '2026-12-06', w: 0 }];
    expect(storyOfDay(s, DAY).id).not.toBe(was);
    s.riddleLog = talesFor(1).map((x) => ({ id: x.id, d: '2026-12-06', w: 0 }));     // all played: one of them all the same
    expect(lvl1.has(storyOfDay(s, DAY).id)).toBe(true);
    s.riddleDay = { day: DAY, id: was };
    expect(storyOfDay(s, DAY).id).toBe(was);
    s.riddleDay = { day: DAY, id: 'struck_out' };                                      // a story no longer in the list
    expect(TALES.some((x) => x.id === storyOfDay(s, DAY).id)).toBe(true);
  });
});

describe('the cat\'s card (installRiddleDay)', () => {
  beforeEach(() => { document.body.innerHTML = ''; riddleDayState.held = false; riddleDayState.day = DAY; holdCards('other', false); });
  afterEach(() => { riddleDayState.day = null; document.body.innerHTML = ''; });

  function game(world = 'fairy', result: TaskResult = { solved: true, wrong: 1 }) {
    const save: Save = defaultSave(), lines: string[] = [];
    const task = vi.fn(async () => result);
    const g = {
      worldId: world, save, busy: false, paused: false, started: () => true, persist: vi.fn(),
      speech: { line: (k: string) => { lines.push(k); return Promise.resolve(); } },
      task, hooksFor: () => ({}), plan: { done: vi.fn() }, hero: { root: new THREE.Object3D() },
      addStars: (n: number) => { save.stars += n; }, above: () => new THREE.Vector3(), praise: vi.fn(async () => {}),
    };
    const day = installRiddleDay(g as unknown as Game);
    const tick = (s = 1, canMove = true) => { for (let t = 0; t < s; t++) day.update(1, canMove); };
    const card = () => document.getElementById('riddleDayCard');
    const settle = () => new Promise<void>((r) => { setTimeout(r, 0); });
    return { g, save, lines, task, day, tick, card, settle };
  }

  it('in the first world, after a calm while: the card and the cat\'s offer; ✕ puts it off to tomorrow, nothing lost', async () => {
    const h = game();
    h.tick(RIDDLE_DAY_WAIT_S - 1);
    expect(h.card()).toBeNull();
    h.tick();
    expect(h.card()).not.toBeNull();
    expect(h.lines).toEqual(['riddle_offer']);
    expect(h.save.riddleDay).toEqual({ day: DAY, id: storyOfDay(defaultSave(), DAY).id });
    const stars = h.save.stars;
    document.getElementById('riddleDayNo')!.click(); await h.settle();
    expect(h.save.riddleDay?.end).toBe('later');
    expect(h.save.stars).toBe(stars);
    h.tick(30);
    expect(h.card()).toBeNull();
    riddleDayState.day = '2026-12-08';                                                 // tomorrow: again
    h.tick(RIDDLE_DAY_WAIT_S);
    expect(h.card()).not.toBeNull();
  });

  it('«Так!»: the problem played; solved - «Задачі» recorded, its stars once, the hook told its level; no second today', async () => {
    const h = game(), told: number[] = [];
    const off = onRiddleSolved((l) => told.push(l));
    h.tick(RIDDLE_DAY_WAIT_S);
    document.getElementById('riddleDayYes')!.click(); await h.settle(); await h.settle();
    expect(h.task).toHaveBeenCalledTimes(1);
    expect(h.save.riddleDay?.end).toBe('solved');
    expect(h.save.stars).toBe(RIDDLE_DAY_STARS);
    expect(h.save.skills.problems?.tasks).toBe(1);
    expect(told).toEqual([1]);
    expect(h.g.praise).toHaveBeenCalledTimes(1);
    off();
    h.tick(30);
    expect(h.card()).toBeNull();
    riddleDayState.day = '2026-12-05';                                                 // the clock turned back: no second
    h.tick(30);
    expect(h.card()).toBeNull();
  });

  it('the problem closed: put off to tomorrow, no star, «Задачі» as it was (R44)', async () => {
    const h = game('hub', { solved: false, wrong: 2 });
    h.tick(RIDDLE_DAY_WAIT_S);
    expect(h.card()).not.toBeNull();                                                   // the hub too
    const skills = JSON.stringify(h.save.skills);
    document.getElementById('riddleDayYes')!.click(); await h.settle(); await h.settle();
    expect(h.save.riddleDay?.end).toBe('later');
    expect(h.save.stars).toBe(0);
    expect(JSON.stringify(h.save.skills)).toBe(skills);
    h.tick(30);
    expect(h.card()).toBeNull();
  });

  it('not in another world, not while held, not while another card holds the place; taken away when the screen is not hers', async () => {
    const sea = game('sea');
    sea.tick(30);
    expect(sea.card()).toBeNull();
    sea.day.update(0, true);
    document.body.innerHTML = '';
    riddleDayState.held = true;
    const held = game();
    held.tick(30);
    expect(held.card()).toBeNull();
    riddleDayState.held = false;
    holdCards('other', true);
    held.tick(30);
    expect(held.card()).toBeNull();
    holdCards('other', false);
    held.tick(RIDDLE_DAY_WAIT_S);
    expect(held.card()).not.toBeNull();
    held.tick(1, false);                                                               // she cannot move: taken away
    await held.settle();
    expect(held.card()).toBeNull();
    expect(held.day.state()).toMatchObject({ withdrawn: 1, due: true });
    held.tick(RIDDLE_DAY_WAIT_S);                                                      // offered again, the same story
    expect(held.card()).not.toBeNull();
    expect(held.save.riddleDay?.end).toBeUndefined();
  });
});
