// @vitest-environment happy-dom
/**
 * The scrolls of the day (Season 2, step 3, part A; PLAY-42): one or two a day in a world of places of reading, never
 * where a star of the day is, chosen by the day; every place has the forms of every text; on levels 1-2 a scroll is read
 * on the panel of "read it to the guest", the picture of its place among others, with no voice of Pip.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Spoken } from '../core/audio';
import { createRng } from '../core/rng';
import { defaultSave } from '../core/save';
import { setEnVoice } from '../s2/types';
import { SCROLL_TEMPLATES, scrollText } from '../s2/scroll-texts';
import { MYSTERY_SPOTS as FAIRY_SPOTS } from '../worlds/fairy/layout';
import { READ_PLACES as FAIRY_PLACES } from '../worlds/fairy/read-places';
import { MYSTERY_SPOTS as FOREST_SPOTS } from '../worlds/forest/layout';
import { READ_PLACES as FOREST_PLACES } from '../worlds/forest/read-places';
import { dailyStars } from './mystery';
import { READ_PICTURE } from './signpost-world';
import { dailyScrolls, scrollScope, scrollTask, scrollsOf, scrollsOn, textOf } from './scrolls';
import { picturesAt } from './tasks/tell';
import type { ReadPlace } from './worldtasks/signpost';
import { showTask, type TaskHooks } from './taskviews/panel';
import { WON_MAX_MS } from './taskviews/fly';

const WORLDS = [['fairy', FAIRY_SPOTS.length, FAIRY_PLACES], ['forest', FOREST_SPOTS.length, FOREST_PLACES]] as const;
const DAYS = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10));
const bare = (w: string) => w.replace(/^[^\p{L}ʼ']+|[^\p{L}ʼ']+$/gu, '');

describe('the scrolls of a day (./scrolls.ts)', () => {
  it.each(WORLDS)('%s: one or two a day, on places with no star of that day, each naming two different places of the world; the same all day', (world, spots, places) => {
    const counts = new Set<number>();
    for (const day of DAYS) {
      const list = dailyScrolls(world, day, spots, places), stars = new Set(dailyStars(world, day, spots).map((s) => s.spot));
      counts.add(list.length);
      expect(list.length, day).toBeGreaterThanOrEqual(1);
      expect(list.length, day).toBeLessThanOrEqual(2);
      expect(new Set(list.map((s) => s.spot)).size, day).toBe(list.length);
      for (const s of list) {
        expect(stars.has(s.spot), `${day}: a scroll on the place of a star`).toBe(false);
        expect(s.spot, day).toBeLessThan(spots);
        expect(places.map((p) => p.id), day).toContain(s.place);
        expect(places.map((p) => p.id), day).toContain(s.then);
        expect(s.then, day).not.toBe(s.place);
      }
      expect(dailyScrolls(world, day, spots, places)).toEqual(list);
    }
    expect([...counts].sort()).toEqual([1, 2]);
  });

  it('none in a world of fewer than two places of reading; none before Pip is met', () => {
    expect(dailyScrolls('fairy', DAYS[0], FAIRY_SPOTS.length, FAIRY_PLACES.slice(0, 1))).toEqual([]);
    const s = defaultSave();
    expect(scrollsOn(s)).toBe(false);
    s.pip = { ...s.pip, met: true };
    expect(scrollsOn(s)).toBe(true);
  });

  it('the state of a day: a new day starts it anew, nothing found', () => {
    const ws = { quests: {}, final: false, starsTaken: [], flags: {}, pos: null };
    scrollsOf(ws, '2026-12-02').found.push(1);
    expect(scrollsOf(ws, '2026-12-02').found).toEqual([1]);
    expect(scrollsOf(ws, '2026-12-03')).toEqual({ day: '2026-12-03', found: [] });
  });
});

describe('the texts of the scrolls (src/s2/scroll-texts.ts)', () => {
  it.each(WORLDS)('%s: every place in every text, its key words words of the text; on level 5 the place and the next', (_w, _s, places) => {
    for (const p of places) {
      for (let t = 0; t < SCROLL_TEMPLATES; t++) {
        const x = scrollText(p, t), words = x.uk.split(/\s+/).map(bare);
        expect(x.uk.includes(p.near.uk) || x.uk.includes(p.to.uk), `${p.id} ${t}: ${x.uk}`).toBe(true);
        expect(x.ru.includes(p.near.ru) || x.ru.includes(p.to.ru), `${p.id} ${t}: ${x.ru}`).toBe(true);
        for (const k of x.key) expect(words, `${p.id} ${t}`).toContain(k);
        expect(x.uk).not.toMatch(/свит/i);
      }
      const then = places.find((q) => q.id !== p.id)!, two = scrollText(p, 0, then);
      expect(two.uk).toBe(`Спочатку йди ${p.to.uk}, потім шукай ${then.near.uk}.`);
      expect(two.key).toHaveLength(2);
    }
  });

  it('a place she is sent to (`go`: the sky\'s bridges) is named by its `to` form only, alone and second on level 5', () => {
    const sky = (id: string, uk: string, ru: string) => ({ id, x: 0, z: 0, kind: 'mill', near: { uk: `біля ${uk}`, ru: `у ${ru}` }, to: { uk: `до ${uk}`, ru: `к ${ru}` }, go: true }) as unknown as ReadPlace;
    const mills = sky('mills', 'млинів', 'мельницам'), pier = sky('pier', 'причалу', 'причалу');
    for (let t = 0; t < SCROLL_TEMPLATES; t++) expect(scrollText(mills, t)).toEqual({ uk: 'Іди до млинів!', ru: 'Иди к мельницам!', key: ['млинів'] });
    expect(scrollText(FAIRY_PLACES[0], 0, pier).uk).toBe(`Спочатку йди ${FAIRY_PLACES[0].to.uk}, потім йди до причалу.`);
    expect(scrollText(FAIRY_PLACES[0], 0, pier).key).toEqual([FAIRY_PLACES[0].to.uk.split(' ').at(-1), 'причалу']);
  });

  it('a scroll read on levels 1-4 names one place; on level 5 two', () => {
    const [sc] = dailyScrolls('fairy', DAYS[0], FAIRY_SPOTS.length, FAIRY_PLACES);
    const at = (id: string) => FAIRY_PLACES.find((p) => p.id === id)!;
    expect(textOf(sc, FAIRY_PLACES, 3)).toEqual(scrollText(at(sc.place), sc.template));
    expect(textOf(sc, FAIRY_PLACES, 5)).toEqual(scrollText(at(sc.place), sc.template, at(sc.then)));
  });
});

describe('a scroll on the panel (levels 1-2 of reading)', () => {
  const said: unknown[] = [];
  beforeEach(() => {
    vi.useFakeTimers(); said.length = 0;
    document.body.innerHTML = '<div id="task" class="hidden"><button id="taskClose"></button><div id="taskStage" class="t-stage"></div><div id="taskOpts" class="t-opts"></div></div>';
    setEnVoice({ say: (id) => { said.push(id); return Promise.resolve(); }, has: () => true });
  });
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); document.body.innerHTML = ''; setEnVoice(null); });

  it.each([1, 2])('level %i: its text on a scroll, the cat asks; the picture of its place once among others; found, no voice of Pip', async (level) => {
    const [sc] = dailyScrolls('forest', DAYS[3], FOREST_SPOTS.length, FOREST_PLACES);
    const spec = scrollTask(level, sc, FOREST_PLACES, createRng('s'), READ_PICTURE);
    const place = FOREST_PLACES.find((p) => p.id === sc.place)!;
    expect(spec.prompt).toBe('q_scroll');
    expect(spec.body.options).toHaveLength(picturesAt(level));
    expect(new Set(spec.body.options).size).toBe(spec.body.options.length);
    expect(spec.body.options[spec.body.answer]).toBe(READ_PICTURE[place.kind]);
    expect([spec.body.also, spec.body.pip, spec.body.look]).toEqual([null, undefined, 'scroll']);
    const prompts: string[] = [];
    const quick = () => Promise.resolve() as Spoken;
    const hooks: TaskHooks = { prompt: (k) => { prompts.push(k); }, number: () => {}, good: () => {}, wrong: quick, hint: quick };
    const done = showTask(spec, hooks);
    expect(prompts).toEqual(['q_scroll']);
    expect(document.querySelector('.tell-sign.tell-scroll .tell-read')!.textContent).toBe(spec.body.uk);
    (document.querySelectorAll<HTMLElement>('.tell-pic')[spec.body.answer]).dispatchEvent(new PointerEvent('pointerdown'));
    vi.advanceTimersByTime(WON_MAX_MS);
    expect(await done).toEqual({ solved: true, wrong: 0 });
    expect(said).toEqual([]);
  });
});

describe('the scope of a scroll\'s signpost', () => {
  it('undoes what it was handed, the last first, and its timers; a second dispose does nothing', () => {
    vi.useFakeTimers();
    const scope = scrollScope(), done: string[] = [];
    scope.own(() => done.push('a'));
    scope.own({ dispose: () => done.push('b') });
    scope.timeout(() => done.push('late'), 100);
    scope.dispose();
    scope.dispose();
    vi.advanceTimersByTime(200);
    expect(done).toEqual(['b', 'a']);
    expect(scope.disposed).toBe(true);
    scope.own(() => done.push('after'));
    expect(done).toEqual(['b', 'a', 'after']);
    vi.useRealTimers();
  });
});
