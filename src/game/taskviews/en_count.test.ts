// @vitest-environment happy-dom
/**
 * "How many?" in English up to twenty (Season 2, step 3; LEARN-22 as docs/18 adds to it): on level 5 of the English words
 * 11-20 things in frames of ten, the answer one of four numbers around it, every number said in the book's voice -
 * six…twenty its recorded numbers; levels 1-4 as before, up to five.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Spoken } from '../../core/audio';
import { createRng } from '../../core/rng';
import { EN } from '../../s2/strings-en';
import { setEnVoice } from '../../s2/types';
import { OPTIONS, RANGE, TOP_20, generate, numberClip } from '../tasks/en_count';
import { showTask, type TaskHooks } from './panel';

describe('"how many?" in English: up to twenty on level 5', () => {
  it('a clip for every number 1-20: the words of the book, then its numbers; none outside', () => {
    for (let n = 1; n <= TOP_20; n++) expect(EN.has(numberClip(n)!), String(n)).toBe(true);
    expect([numberClip(0), numberClip(21)]).toEqual([null, null]);
    expect([numberClip(5), numberClip(6), numberClip(20)]).toEqual(['wb_w_five', 'en_n_6', 'en_n_20']);
  });

  it.each([1, 2, 3, 4, 5])('level %i: the things of its range; the five buttons up to level 4, four numbers around it on 5', (level) => {
    for (let i = 0; i < 500; i++) {
      const s = generate(level, createRng(`c${level}-${i}`)), [lo, hi] = RANGE(level);
      expect(s.body.n).toBeGreaterThanOrEqual(lo);
      expect(s.body.n).toBeLessThanOrEqual(hi);
      if (level <= 4) expect(s.body.options).toEqual(OPTIONS);
      else {
        expect(s.body.options).toHaveLength(4);
        expect(s.body.options).toContain(s.body.n);
        for (const o of s.body.options) expect(o >= 0 && o <= TOP_20).toBe(true);
      }
    }
    expect(RANGE(5)).toEqual([11, 20]);
  });

  describe('on the panel', () => {
    const said: string[] = [];
    beforeEach(() => {
      vi.useFakeTimers(); said.length = 0;
      document.body.innerHTML = '<div id="task" class="hidden"><button id="taskClose"></button><div id="taskStage" class="t-stage"></div><div id="taskOpts" class="t-opts"></div></div>';
      setEnVoice({ say: (id) => { said.push(String(id)); return Promise.resolve(); }, has: () => true });
    });
    afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); document.body.innerHTML = ''; setEnVoice(null); });

    it('level 5: the things in frames of ten; a thing tapped is counted in English past five', () => {
      const quick = () => Promise.resolve() as Spoken;
      const hooks: TaskHooks = { prompt: () => {}, number: () => {}, good: () => {}, wrong: quick, hint: quick };
      const s = generate(5, createRng('panel'));
      void showTask(s, hooks);
      expect(document.querySelectorAll('#taskStage .tf').length).toBe(Math.ceil(s.body.n / 10));
      const things = [...document.querySelectorAll<HTMLElement>('#taskStage .it')];
      for (const t of things.slice(0, 7)) t.dispatchEvent(new PointerEvent('pointerdown'));
      expect(said.slice(0, 7)).toEqual(['wb_w_one', 'wb_w_two', 'wb_w_three', 'wb_w_four', 'wb_w_five', 'en_n_6', 'en_n_7']);
    });
  });
});
