/**
 * The orders of the building (LEARN-45, ./jobs.ts): numbers within their ranges and to 20 all the way, the answer the
 * sum of the example, four answers with the right one and the hasty one, the words by the numbers in their forms, both
 * languages, the levels 1-5, no catch.
 */
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../core/util';
import { JOB, JOBS, JOB_MAX, WORDS, answerOf, exampleOf, formOf, isJob, jobExample, jobOf, jobsFor, numbersOf, textOf } from './jobs';
import { TALES } from '../../s3/riddle-tales';
import { sentencesOf } from '../taskviews/riddle';

const SEEDS = Array.from({ length: 300 }, (_, i) => i + 1);

describe('the forms of a word by its number', () => {
  it('1, 21 - the first; 2-4, 22-24 - the second; 0, 5-20, 25 - the third', () => {
    expect([1, 21, 31].map(formOf)).toEqual([0, 0, 0]);
    expect([2, 3, 4, 22, 24].map(formOf)).toEqual([1, 1, 1, 1, 1]);
    expect([0, 5, 9, 10, 11, 12, 14, 15, 20, 25].map(formOf)).toEqual([2, 2, 2, 2, 2, 2, 2, 2, 2, 2]);
  });
  it('the text takes the word in its form, in both languages', () => {
    expect(textOf('{r:row} по {n:board}', 'uk', { r: 2, n: 5 })).toBe('2 ряди по 5 дощок');
    expect(textOf('{r:row} по {n:board}', 'ru', { r: 3, n: 4 })).toBe('3 ряда по 4 доски');
    expect(textOf('{a:nail}, {b}', 'uk', { a: 1, b: 7 })).toBe('1 цвях, 7');
    expect(() => textOf('{z}', 'uk', { a: 1 })).toThrow();
    expect(() => textOf('{a:spoon}', 'uk', { a: 1 })).toThrow();
  });
});

describe('the list of the orders', () => {
  it('ids of their own (job_...), none a story of «Смішні задачки»; every level 1-5 has two or more', () => {
    const ids = JOBS.map((j) => j.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) { expect(isJob(id), id).toBe(true); expect(id.startsWith(JOB)).toBe(true); }
    for (const t of TALES) expect(isJob(t.id), t.id).toBe(false);
    for (let l = 1; l <= 5; l++) expect(JOBS.filter((j) => j.level === l).length, `level ${l}`).toBeGreaterThanOrEqual(2);
  });
  it('both languages: every number and word of one in the other, the question last, no number at a sentence\'s start', () => {
    const marks = (s: string) => [...s.matchAll(/\{(\w+)(?::(\w+))?\}/g)].map((m) => m[0]).sort();
    for (const j of JOBS) {
      expect(marks(j.ru), j.id).toEqual(marks(j.uk));
      for (const [, w] of [...j.uk.matchAll(/\{\w+:(\w+)\}/g)]) expect(WORDS[w], `${j.id}: ${w}`).toBeDefined();
      for (const text of [j.uk, j.ru]) {
        const s = sentencesOf(text);
        expect(s.at(-1), j.id).toMatch(/\?$/);
        for (const x of s) expect(x, j.id).not.toMatch(/^\{/);
        for (const k of marks(text).map((m) => m.slice(1).split(/[:}]/)[0])) expect(Object.keys(j.range), `${j.id}: ${k}`).toContain(k);
      }
    }
  });
});

describe('the numbers of an order', () => {
  it('within their ranges and conditions; the answer above 0; every number and every sum on the way 20 at most', () => {
    for (const j of JOBS) for (const seed of SEEDS) {
      const n = numbersOf(j, mulberry32(seed)), terms = j.terms(n);
      for (const [k, [lo, hi]] of Object.entries(j.range)) expect(n[k], `${j.id} ${k}`).toBeGreaterThanOrEqual(lo), expect(n[k]).toBeLessThanOrEqual(hi);
      if (j.when) expect(j.when(n), j.id).toBe(true);
      const right = answerOf(terms);
      expect(right, j.id).toBeGreaterThanOrEqual(1);
      expect(right, j.id).toBeLessThanOrEqual(JOB_MAX);
      let sum = 0;
      for (const t of terms.filter((x) => !x.extra)) { sum += t.sign * t.n; expect(sum, `${j.id} #${seed}`).toBeGreaterThanOrEqual(0); expect(sum).toBeLessThanOrEqual(JOB_MAX); }
      for (const t of terms) expect(t.n).toBeLessThanOrEqual(JOB_MAX);
    }
  });
  it('the levels: 1 within 10, 2 one action to 20, 3 equal parts, 4 two actions, 5 a number too many', () => {
    for (const j of JOBS) for (const seed of SEEDS.slice(0, 50)) {
      const terms = j.terms(numbersOf(j, mulberry32(seed))), own = terms.filter((t) => !t.extra);
      if (j.level === 1) { expect(own.length).toBe(2); expect(answerOf(terms)).toBeLessThanOrEqual(10); expect(Math.max(...own.map((t) => t.n))).toBeLessThanOrEqual(10); }
      if (j.level === 2) expect(own.length, j.id).toBe(2);
      if (j.level === 3) { expect(own.length, j.id).toBeGreaterThanOrEqual(2); expect(new Set(own.map((t) => t.n)).size, j.id).toBe(1); }
      if (j.level >= 4) expect(own.length, j.id).toBeGreaterThanOrEqual(3);
      expect(terms.some((t) => t.extra), j.id).toBe(j.level === 5);
    }
  });
});

describe('the task of an order', () => {
  it('a card of a funny word problem: no catch, the cat\'s question, the text with its numbers in both languages', () => {
    for (const j of JOBS) for (const seed of SEEDS.slice(0, 40)) {
      const s = jobExample(j.level, j, mulberry32(seed)), b = s.body;
      expect([s.type, s.prompt, b.trick, b.id]).toEqual(['riddle', 't_riddle', false, j.id]);
      for (const text of [b.uk, b.ru]) expect(text, j.id).not.toMatch(/[{}]/);
      expect(s.hint?.rungs.length).toBe(3);
    }
  });
  it('four different answers within 0..20, the right one among them, and the hasty one when it is another number', () => {
    for (const j of JOBS) for (const seed of SEEDS.slice(0, 80)) {
      const rng = mulberry32(seed), n = numbersOf(j, mulberry32(seed));
      const s = jobExample(j.level, j, rng), b = s.body, right = answerOf(j.terms(n));
      expect(b.options.length).toBe(4);
      expect(new Set(b.options).size).toBe(4);
      expect(b.options.every((v) => v >= 0 && v <= JOB_MAX)).toBe(true);
      expect(b.options[b.answer], `${j.id} #${seed}`).toBe(right);
      for (const v of j.tempting?.(n) ?? []) if (v !== right && v >= 0 && v <= JOB_MAX) expect(b.options, `${j.id} #${seed} hasty ${v}`).toContain(v);
    }
  });
  it('rung 2 draws the numbers of the example as groups, the number too many crossed out; the example without its answer', () => {
    const rows = JOBS.find((j) => j.id === 'job_rows')!;
    const s = jobExample(3, rows, mulberry32(5)), b = s.body;
    expect(b.parts.length).toBeGreaterThanOrEqual(2);
    expect(new Set(b.parts.map((p) => p.n)).size).toBe(1);
    expect(b.example).toBe(b.parts.map((p) => p.n).join(' + '));
    const extra = JOBS.find((j) => j.id === 'job_rows_extra')!;
    const e = jobExample(5, extra, mulberry32(5)).body;
    expect(e.parts.filter((p) => p.extra).length).toBe(1);
    expect(e.example.split(' + ').length).toBe(e.parts.length - 1);
    expect(exampleOf([{ n: 8, sign: 1, emoji: '' }, { n: 8, sign: 1, emoji: '' }, { n: 13, sign: -1, emoji: '' }])).toBe('8 + 8 − 13');
  });
  it('the orders of a level: its own, else the nearest level below; one drawn of them', () => {
    expect(jobsFor(3).every((j) => j.level === 3)).toBe(true);
    expect(jobsFor(9).every((j) => j.level === 5)).toBe(true);
    expect(jobsFor(0).every((j) => j.level === 1)).toBe(true);
    const ids = new Set(SEEDS.slice(0, 40).map((seed) => jobOf(4, mulberry32(seed)).body.id));
    expect([...ids].every((id) => JOBS.find((j) => j.id === id)!.level === 4)).toBe(true);
    expect(ids.size).toBeGreaterThan(1);
  });
  it('the same rng gives the same order', () => {
    expect(JSON.stringify(jobOf(4, mulberry32(9)))).toBe(JSON.stringify(jobOf(4, mulberry32(9))));
  });
});
