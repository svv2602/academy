// @vitest-environment happy-dom
/**
 * «Час» (./time.ts, docs/worlds/world-6.md, the row «Час»): five levels - the part of the day, whole hours, «пів на»,
 * hours later, minutes by five; the answer always among four written choices; the times the feeding clock takes
 * (`clockOf`); the face drawn as the time is; the hint said by nobody until rung 3.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Spoken } from '../../core/audio';
import { createRng } from '../../core/rng';
import { t, type Key } from '../../ui/strings';
import { LATE_SKILLS, SKILLS } from '../skills';
import { SKILL, showTask, type TaskHooks } from '../taskviews/panel';
import { clockFace } from '../taskviews/time';
import { SHAKE_MS } from '../taskviews/flow';
import { PARTS, SCENES, time, clockOf, digits, generate, halfKey, next, partKey, timeText } from './time';

const SEEDS = Array.from({ length: 300 }, (_, i) => `ck${i}`);

describe('the tasks of the time', () => {
  it('is the skill «Час», a late one: no field of a save until its first task', () => {
    expect(SKILL.time).toBe('time');
    expect(SKILLS).toContain('time');
    expect(LATE_SKILLS).toContain('time');
    expect(t('sk_time')).toBe('Час');
  });

  it('level by level asks what its row of the table asks, the answer once among four distinct choices', () => {
    const ops = ['part', 'hour', 'half', 'later', 'min'];
    for (let level = 1; level <= 5; level++) {
      for (const seed of SEEDS) {
        const s = generate(level, createRng(seed)), b = s.body;
        expect(s.type).toBe('time');
        expect(b.op).toBe(ops[level - 1]);
        expect(b.choices).toHaveLength(4);
        expect(new Set(b.choices).size).toBe(4);
        expect(b.choices.filter((c) => c === b.answer)).toHaveLength(1);
        expect(time.answer(s, null, b.answer)).toBe('right');
        expect(time.solution(s, null)).toEqual([b.answer]);
        if (level > 1) { expect(b.h).toBeGreaterThanOrEqual(1); expect(b.h).toBeLessThanOrEqual(12); }
      }
    }
  });

  it('the answers are the time of the face: the part of its picture, the hour, half past as «пів на» the next hour, the hours later round 12, the minutes', () => {
    for (const seed of SEEDS) {
      const p = generate(1, createRng(seed)).body;
      expect(SCENES[p.part!].map((x) => x.join(''))).toContain(p.scene!.join(''));
      expect(p.answer).toBe(partKey(p.part!));
      expect(p.choices.sort()).toEqual(PARTS.map(partKey).sort());
      const h = generate(2, createRng(seed)).body;
      expect([h.m, h.answer]).toEqual([0, digits(h.h, 0)]);
      const half = generate(3, createRng(seed)).body;
      expect([half.m, half.answer]).toEqual([30, halfKey(next(half.h))]);
      expect(half.choices).toContain(halfKey(half.h));            // the hour the short hand has passed: the mistake offered
      const later = generate(4, createRng(seed));
      expect([2, 3]).toContain(later.body.n);
      expect(later.body.answer).toBe(digits((later.body.h + later.body.n! - 1) % 12 + 1, 0));
      expect(later.cond).toEqual({ key: 'cond_time_later', vars: { n: later.body.n } });
      const min = generate(5, createRng(seed)).body;
      expect(min.m % 5).toBe(0);
      expect([0, 30]).not.toContain(min.m);
      expect(min.answer).toBe(digits(min.h, min.m));
    }
    expect([next(12), next(11, 3), next(1, -1)]).toEqual([1, 2, 12]);
    expect(t(halfKey(4))).toBe('пів на четверту');
    expect(t(halfKey(1))).toBe('пів на першу');
  });

  it('the feeding clock takes its times by level and names them: digits, or «пів на» for half past', () => {
    for (const seed of SEEDS) {
      expect(clockOf(2, createRng(seed)).m).toBe(0);
      expect(clockOf(3, createRng(seed)).m).toBe(30);
      expect(clockOf(4, createRng(seed)).m).toBe(0);
      expect(clockOf(5, createRng(seed)).m % 5).toBe(0);
    }
    expect(timeText(7, 0)).toEqual({ text: '7:00' });
    expect(timeText(7, 25)).toEqual({ text: '7:25' });
    expect(timeText(7, 30)).toEqual({ key: 'half_8' });
    expect(timeText(12, 30)).toEqual({ key: 'half_1' });
  });

  it('every written answer is a text of the strings or digits: no key shows as itself', () => {
    for (let level = 1; level <= 5; level++) {
      for (const c of generate(level, createRng('w')).body.choices) {
        if (/^\d{1,2}:\d\d$/.test(c)) continue;
        expect(t(c as Key)).not.toBe(c);
      }
    }
  });
});

describe('the face', () => {
  it('turns the short hand between the hours and the long one by the minutes', () => {
    const f = clockFace(3, 30);
    expect(f.hour.getAttribute('transform')).toBe('rotate(105 100 100)');
    expect(f.minute.getAttribute('transform')).toBe('rotate(180 100 100)');
    expect(f.num(12).textContent).toBe('12');
    f.set(12, 0);
    expect(f.hour.getAttribute('transform')).toBe('rotate(0 100 100)');
  });
});

const MARKUP = '<div id="task" class="hidden"><button id="taskClose"></button>'
  + '<div id="taskStage" class="t-stage"></div><div id="taskOpts" class="t-opts"></div></div>';

describe('on the panel', () => {
  beforeEach(() => { vi.useFakeTimers(); document.body.innerHTML = MARKUP; });
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); document.body.innerHTML = ''; });

  const tap = (e: Element) => { e.dispatchEvent(new PointerEvent('pointerdown')); };
  function hooks() {
    const hints: (Key | null)[] = [];
    const quick = () => Promise.resolve() as Spoken;
    const h: TaskHooks = { prompt: () => {}, number: () => {}, good: () => {}, wrong: quick, hint: (k) => { hints.push(k); return quick(); } };
    return { h, hints };
  }

  it('the choices are written (words, «пів на …», digits), the condition read over the face; nothing said until rung 3', async () => {
    const spec = generate(3, createRng('half'));
    const { h, hints } = hooks();
    void showTask(spec, h);
    const opts = [...document.querySelectorAll<HTMLElement>('#taskOpts .opt')];
    expect(opts.map((o) => o.textContent)).toEqual(spec.body.choices.map((k) => t(k as Key)));
    expect(document.querySelector('#taskStage .ck-face')).not.toBeNull();
    const wrong = opts.filter((o) => o.textContent !== t(spec.body.answer as Key));
    tap(wrong[0]); await vi.advanceTimersByTimeAsync(SHAKE_MS + 10);
    tap(wrong[1]); await vi.advanceTimersByTimeAsync(SHAKE_MS + 10);
    // rung 2 shows on the face: the short hand and its hour, the hour after it, the long hand's 6
    expect(document.querySelectorAll('#taskStage .ck-lit').length).toBeGreaterThanOrEqual(3);
    tap(wrong[2]); await vi.advanceTimersByTimeAsync(SHAKE_MS + 10);
    expect(hints.filter((k) => k !== null)).toEqual(['h3_show']);
    expect(document.querySelector('#taskOpts .opt.pulse')?.textContent).toBe(t(spec.body.answer as Key));
  });

  it('the hours later: rung 2 steps the short hand on hour by hour to the answer', async () => {
    const spec = generate(4, createRng('later'));
    const { h } = hooks();
    void showTask(spec, h);
    const opts = [...document.querySelectorAll<HTMLElement>('#taskOpts .opt')].filter((o) => o.textContent !== spec.body.answer);
    tap(opts[0]); await vi.advanceTimersByTimeAsync(SHAKE_MS + 10);
    tap(opts[1]); await vi.advanceTimersByTimeAsync(SHAKE_MS + 10 + 750 * 4);
    const [hh] = spec.body.answer.split(':').map(Number);
    expect(document.querySelector('#taskStage .ck-hour')!.getAttribute('transform')).toBe(`rotate(${(hh % 12) * 30} 100 100)`);
  });

  it('minutes by five: rung 2 writes the fives round the face up to the long hand', async () => {
    const spec = generate(5, createRng('min'));
    const { h } = hooks();
    void showTask(spec, h);
    const opts = [...document.querySelectorAll<HTMLElement>('#taskOpts .opt')].filter((o) => o.textContent !== spec.body.answer);
    tap(opts[0]); await vi.advanceTimersByTimeAsync(SHAKE_MS + 10);
    tap(opts[1]); await vi.advanceTimersByTimeAsync(SHAKE_MS + 10 + 500 * 12);
    const fives = [...document.querySelectorAll('#taskStage .ck-five-n')].map((e) => Number(e.textContent));
    expect(fives.at(-1)).toBe(spec.body.m);
  });
});
