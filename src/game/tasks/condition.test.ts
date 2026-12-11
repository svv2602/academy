// @vitest-environment node
/**
 * The condition of a task, read and not said (the customer's «делаем, старые удаляем» of 2026-12-11, ./condition.ts):
 * addition, take away, counting and the neighbours of a number carry their very example (`cond`) - its numbers in
 * digits on the panel; the rest of the questions of tasks are read as they are. Who gives a task says a general line.
 */
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../core/util';
import { STRINGS as S, type Key } from '../../ui/strings';
import { add } from './add';
import { sub } from './sub';
import { ITEM, count } from './count';
import { neighbors } from './neighbors';
import { THINGS } from './types';
import { KEY_WORDS, NO_CONDITION, READ_MS, conditionText, isQuestion, litPieces, wordsOf } from './condition';

const TASKS = 1000;
const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8];

describe('the condition of the example', () => {
  it.each(LEVELS)(`addition, level %i: ${TASKS} tasks write their own numbers, in their order`, (level) => {
    for (let i = 0; i < TASKS; i++) {
      const s = add.generate(level, mulberry32(level * 100_000 + i)), { a, b } = s.body, why = `seed #${i}: ${a} + ${b}`;
      expect(s.prompt, why).toBe('t_add');
      expect(s.cond, why).toEqual({ key: 'cond_add', vars: { a, b } });
      expect(conditionText(s.prompt as Key, s.cond), why).toBe(`Скільки буде ${a} + ${b}?`);
    }
  });

  it.each(LEVELS)(`take away, level %i: ${TASKS} tasks write all and gone`, (level) => {
    for (let i = 0; i < TASKS; i++) {
      const s = sub.generate(level, mulberry32(level * 100_000 + i)), { total, gone } = s.body, why = `seed #${i}: ${total} - ${gone}`;
      expect(s.prompt, why).toBe('t_sub');
      expect(conditionText(s.prompt as Key, s.cond), why).toBe(`Скільки буде ${total} − ${gone}?`);
    }
  });

  it('counting names the things it shows when they have a name, else reads its general question', () => {
    for (let i = 0; i < TASKS; i++) {
      const s = count.generate(1 + (i % 5), mulberry32(i)), item = ITEM[s.body.thing], why = `seed #${i}: ${s.body.thing}`;
      expect(s.prompt, why).toBe('t_count');
      expect(s.cond, why).toEqual(item ? { key: `cond_count_${item}` } : undefined);
      expect(conditionText(s.prompt as Key, s.cond), why).toBe(item ? (S.uk as Record<string, string>)[`cond_count_${item}`] : S.uk.t_count);
    }
    // every named thing has its line
    for (const t of THINGS.filter((x) => ITEM[x])) expect(Object.hasOwn(S.uk, `cond_count_${ITEM[t]}`), t).toBe(true);
  });

  it('the neighbours of a number write the number', () => {
    for (let i = 0; i < 300; i++) {
      const s = neighbors.generate(4, mulberry32(i)), n = s.body.n;
      expect(conditionText(s.prompt as Key, s.cond)).toMatch(new RegExp(`(перед числом|після числа) ${n}\\?$`));
    }
  });

  it('no condition keeps a placeholder unfilled', () => {
    for (const k of Object.keys(S.uk).filter((x) => x.startsWith('cond_'))) {
      const text = conditionText('t_add', { key: k as Key, vars: { a: 7, b: 3 } });
      expect(text, k).not.toMatch(/[{}]/);
    }
  });
});

describe('what is read and what is said', () => {
  it('a question of a task is read; the star search and every other line are said', () => {
    expect(['t_add', 't_count', 't_riddle', 't_simon_repeat'].map(isQuestion)).toEqual([true, true, true, true]);
    expect(['t_stars', 't_stars_back', 'q_note', 'task_go_1', 'npc_next'].map(isQuestion)).toEqual([false, false, false, false, false]);
    expect(NO_CONDITION).toEqual(['riddle']);
  });

  it('the words of a condition: a number is a word, a sign none', () => {
    expect(wordsOf('Скільки буде 8 + 5?')).toBe(4);
    expect(wordsOf('Яке число стоїть після числа 12?')).toBe(6);
    expect(READ_MS).toBe(1500);
  });

  it('«Підкажи» lights the numbers, the signs and the key words, and keeps the text whole', () => {
    const text = 'Скільки буде 8 + 5?';
    const p = litPieces(text);
    expect(p.map((x) => x.text).join('')).toBe(text);
    expect(p.filter((x) => x.lit).map((x) => x.text)).toEqual(['8', '+', '5']);
    const q = litPieces('Яке число стоїть перед числом 12?');
    expect(q.filter((x) => x.lit).map((x) => x.text)).toEqual(['перед', '12']);
    // a key word inside another word is not lit
    expect(litPieces('Передача').some((x) => x.lit)).toBe(false);
    expect(KEY_WORDS.length).toBeGreaterThan(10);
  });
});
