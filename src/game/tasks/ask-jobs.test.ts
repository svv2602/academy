/**
 * The counts of what Вушко asks for (./ask-jobs.ts): five templates an ask, one a level, the rules of the orders kept
 * (./jobs.test.ts), her caps, live Ukrainian with every number's word in its form.
 */
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../core/util';
import { ASK_PIECE, type AskKind } from '../glade-plot';
import { sentencesOf } from '../taskviews/riddle';
import { askJobOf, askJobs } from './ask-jobs';
import { JOB_MAX, WORDS, answerOf, formOf, isJob, jobExample, numbersOf } from './jobs';
import { JOB_ART } from './job-art';
import { capOfLevel, fitsCaps } from './number-cap';

const KINDS = Object.keys(ASK_PIECE) as AskKind[];
const SEEDS = Array.from({ length: 80 }, (_, i) => i + 1);

describe('the count of an ask', () => {
  it('five templates an ask, one a level, each with a picture; the question last, no number at a sentence\'s start', () => {
    expect(KINDS.length).toBe(7);
    for (const kind of KINDS) {
      const all = askJobs(kind);
      expect(all.map((j) => j.level), kind).toEqual([1, 2, 3, 4, 5]);
      for (const j of all) {
        expect(isJob(j.id), j.id).toBe(true);
        expect(JOB_ART[j.id], j.id).toBeDefined();
        for (const [, w] of j.uk.matchAll(/\{\w+:(\w+)\}/g)) expect(WORDS[w], `${j.id}: ${w}`).toBeDefined();
        const s = sentencesOf(j.uk);
        expect(s[0], j.id).toMatch(/^Вушко /);
        expect(s.at(-1), j.id).toMatch(/^Скільки .*\?$/);
        for (const x of s) expect(x, j.id).not.toMatch(/^\{/);
        // a number of the ask in words would read as one more to count
        expect(j.uk, j.id).not.toMatch(/ (дві|два|три|чотири) /);
      }
    }
  });
  it('the numbers of the level, every step 0..20, the answer 1 or more and among the four; each number\'s word in its form', () => {
    const forms = Object.values(WORDS).flatMap((w) => w.uk.map((f, i) => [f, i] as const));
    for (const kind of KINDS) for (const j of askJobs(kind)) for (const seed of SEEDS) {
      const terms = j.terms(numbersOf(j, mulberry32(seed))), own = terms.filter((t) => !t.extra);
      let sum = 0;
      for (const t of own) { sum += t.sign * t.n; expect(sum, `${j.id} #${seed}`).toBeGreaterThanOrEqual(0); expect(sum).toBeLessThanOrEqual(JOB_MAX); }
      if (j.level === 1) expect(Math.max(...own.map((t) => t.n)), j.id).toBeLessThanOrEqual(10);
      if (j.level <= 2) expect(own.length).toBe(2);
      if (j.level === 3) expect(new Set(own.map((t) => t.n)).size).toBe(1);
      if (j.level >= 4) expect(own.length).toBe(3);
      expect(terms.some((t) => t.extra), j.id).toBe(j.level === 5);
      const b = jobExample(j.level, j, mulberry32(seed)).body;
      expect(b.options[b.answer], j.id).toBe(answerOf(terms));
      expect(b.options[b.answer]).toBeGreaterThanOrEqual(1);
      expect(new Set(b.options).size).toBe(4);
      expect(b.uk).not.toMatch(/[{}]/);
      const words = [...b.uk.matchAll(/(\d+) ([а-яіїєґ’ʼ']+)/g)];
      for (const [, n, w] of words) {
        const as = forms.filter(([f]) => f === w).map(([, i]) => i);
        if (as.length) expect(as, `${b.uk}`).toContain(formOf(Number(n)));
        else expect(['уранці', 'увечері', 'і'], b.uk).toContain(w);
      }
    }
  });
  it('the texts as they read', () => {
    const at = (kind: AskKind, level: number) => jobExample(level, askJobs(kind)[level - 1], mulberry32(4)).body.uk.replace(/\d+/g, '#');
    expect(at('fence', 1)).toMatch(/^Вушко просить паркан\. Треба # (дошки|дощок)\. Кіт уже приніс #\. Скільки ще треба\?$/);
    expect(at('path', 2)).toMatch(/^Вушко просить доріжку\. Кіт приніс # (камінці|камінців) уранці і # увечері\. Скільки всього камінців він приніс\?$/);
    expect(at('house', 3)).toMatch(/^Вушко просить будиночок\. У кота # візки, у кожному — по # (цеглини|цеглин)\. Скільки всього цеглин\?$/);
    expect(at('lamp', 4)).toMatch(/^Вушко просить ліхтарик\. Треба # (цвяхи|цвяхів)\. Кіт приніс # уранці і # увечері\. Скільки цвяхів ще треба\?$/);
    expect(at('carrot', 5)).toMatch(/^Вушко хоче морквинку\. Треба # (насінини|насінин)\. Кіт приніс # уранці і # увечері, а ще знайшов # (квітки|квіток)\. Скільки насінин ще треба\?$/);
  });
  it('within her addition and subtraction on every ladder; the level\'s own where it can', () => {
    for (const kind of KINDS) {
      for (let level = 1; level <= 5; level++) expect(askJobOf(kind, level, mulberry32(7)).body.id).toBe(`job_ask_${kind}_${level}`);
      for (let a = 1; a <= 5; a++) for (const seed of SEEDS.slice(0, 30)) {
        const caps = { add: capOfLevel(a), sub: capOfLevel(a) }, b = askJobOf(kind, 5, mulberry32(seed), caps).body;
        const signs = [...b.example.matchAll(/[+−]/g)].map((m) => m[0]);
        const terms = b.parts.map((p, i) => ({ n: p.n, sign: (i && signs[i - 1] === '−' ? -1 : 1) as 1 | -1, extra: p.extra }));
        expect(fitsCaps(terms, caps), `add ${a}: ${b.id} ${b.example}`).toBe(true);
      }
    }
  });
});
