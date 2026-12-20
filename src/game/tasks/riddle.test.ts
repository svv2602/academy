import { describe, expect, it } from 'vitest';
import { createRng } from '../../core/rng';
import { TALES, TALE_MAX, formOf, holds, isFixedTale, placesOf, sumOf, tell, termsOf, type Noun, type Slot, type TaleTemplate } from '../../s3/riddle-tales';
import { RECENT_TALES, TALES_ENOUGH, exampleOf, freshTale, generate, recentTales, riddleExample, talesFor } from './riddle';
import { capOfLevel } from './number-cap';
import { STRINGS, isSharedKey } from '../../ui/strings';

const SEEDS = 500;
/**
 * The limit of the test of every story over SEEDS seeds: 1.6 s on a Mac, 6.4 s on a runner of the gate (2026-12-06, red
 * at the default 5 s) - its own limit, more than four times the runner's, as the generators' runs of ../taskviews/play.test.ts.
 */
const EVERY_STORY_MS = 30_000;
const templates = TALES.filter((t): t is TaleTemplate => !isFixedTale(t));
/** The sentences of a text, each up to its . ? or ! */
const sentences = (text: string) => text.split(/(?<=[.?!][»”]?)\s+/);

describe('the stories of the funny word problems (src/s3/riddle-tales.ts, LEARN-41)', () => {
  it('every level of the skill has stories; ids are unique; every story is told', () => {
    for (const level of [1, 2, 3, 4, 5]) expect(TALES.filter((t) => t.level === level).length, `level ${level}`).toBeGreaterThanOrEqual(3);
    expect(new Set(TALES.map((t) => t.id)).size).toBe(TALES.length);
    for (const t of TALES) expect(t.uk.trim(), t.id).not.toBe('');
  });

  it('a template names each number once, each with its range and its picture', () => {
    for (const t of templates) {
      const uk = placesOf(t.uk).map((p) => p.slot);
      expect(new Set(uk).size, `${t.id}: a number named twice`).toBe(uk.length);
      expect(Object.keys(t.range).sort(), t.id).toEqual([...uk].sort());
      for (const s of uk) expect(t.emoji?.[s], `${t.id}: the picture of ${s}`).toBeTruthy();
      expect(termsOf(t.answer), `${t.id}: its answer`).not.toBeNull();
      if (t.extra) {
        expect(uk, t.id).toContain(t.extra);
        expect(termsOf(t.answer)!.map((x) => x.slot), `${t.id}: the number too many is in its answer`).not.toContain(t.extra);
        expect(t.kind, t.id).toBe('extra');
      }
    }
  });

  it('a catch is a fixed story whose naive answer differs from the right one; a fixed story has no places for numbers', () => {
    for (const t of TALES.filter(isFixedTale)) {
      expect(placesOf(t.uk), t.id).toEqual([]);
      if (t.kind === 'trick') { expect(t.naive, t.id).toBeDefined(); expect(t.naive, t.id).not.toBe(t.answer); }
      expect(t.answer, t.id).toBeGreaterThanOrEqual(1);
      expect(t.answer, t.id).toBeLessThanOrEqual(TALE_MAX);
    }
  });

  it('the form of a word by its number: 1 (21) / 2–4 (22–24) / 5 and more, and 11–14', () => {
    expect([1, 2, 3, 4, 5, 9, 10, 11, 12, 14, 15, 20, 21, 22, 24, 25, 111, 112].map(formOf)).toEqual([0, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 0, 1, 1, 2, 2, 2]);
    const nouns: Record<string, Noun> = { кіт: { uk: ['кіт', 'коти', 'котів'], emoji: '🐱' } };
    expect(tell('Було {a:кіт} і ще {b}.', 'uk', { a: 1, b: 5 }, nouns)).toBe('Було 1 кіт і ще 5.');
    expect(tell('Було {a:кіт}.', 'uk', { a: 3 }, nouns)).toBe('Було 3 коти.');
    expect(tell('Було {a:кіт}.', 'uk', { a: 12 }, nouns)).toBe('Було 12 котів.');
    expect(() => tell('{a:пес}', 'uk', { a: 2 }, nouns)).toThrow(/пес/);
  });

  it('a sum and a condition read letters, + and − only; anything else is refused', () => {
    expect(sumOf('a + b - c', { a: 8, b: 9, c: 3 })).toEqual({ value: 14, low: 8, high: 17 });
    expect(holds('b < a', { a: 5, b: 2 })).toBe(true);
    expect(holds('a + b <= 10', { a: 5, b: 6 })).toBe(false);
    expect(holds('a - b - c >= 2', { a: 10, b: 4, c: 4 })).toBe(true);
    expect(termsOf('a * b')).toBeNull();
    expect(() => sumOf('a + e', { a: 1 })).toThrow();
    expect(() => holds('a ~ b', { a: 1, b: 2 })).toThrow();
    expect(exampleOf('a - b - c', { a: 12, b: 3, c: 2 })).toBe('12 − 3 − 2');
  });
});

describe('a funny word problem (src/game/tasks/riddle.ts, LEARN-41)', () => {
  it(`every story on its level, ${SEEDS} seeds: its numbers in range and conditions, the answer its sum, nothing on the way above ${TALE_MAX}`, { timeout: EVERY_STORY_MS }, () => {
    for (const t of TALES) for (let i = 0; i < SEEDS; i++) {
      const spec = riddleExample(t.level, t, createRng(`riddle:${t.id}:${i}`)), b = spec.body, where = `${t.id} #${i}`;
      const right = b.options[b.answer];
      expect(b.options, where).toHaveLength(4);
      expect(new Set(b.options).size, where).toBe(4);
      for (const v of b.options) { expect(v, where).toBeGreaterThanOrEqual(0); expect(v, where).toBeLessThanOrEqual(TALE_MAX); }
      expect([...b.options].sort((x, y) => x - y), where).toEqual(b.options);
      for (const text of [b.uk]) {
        expect(text, where).not.toMatch(/[{}]/);
        for (const s of sentences(text)) expect(s, `${where}: a sentence starts with a number`).not.toMatch(/^\d/);
      }
      if (isFixedTale(t)) {
        expect(right, where).toBe(t.answer);
        if (t.naive !== undefined) expect(b.options, `${where}: the naive answer`).toContain(t.naive);
        expect(b.parts, where).toEqual([]);
        continue;
      }
      const digits = (b.uk.match(/\d+/g) ?? []).map(Number), places = placesOf(t.uk);
      expect(digits, where).toHaveLength(places.length);
      const n = Object.fromEntries(places.map((p, k) => [p.slot, digits[k]])) as Partial<Record<Slot, number>>;
      for (const [slot, [lo, hi]] of Object.entries(t.range) as [Slot, readonly [number, number]][]) {
        expect(n[slot], `${where}: ${slot}`).toBeGreaterThanOrEqual(lo);
        expect(n[slot], `${where}: ${slot}`).toBeLessThanOrEqual(hi);
      }
      for (const c of t.when ?? []) expect(holds(c, n), `${where}: ${c}`).toBe(true);
      const sum = sumOf(t.answer, n);
      expect(right, where).toBe(sum.value);
      expect(sum.value, where).toBeGreaterThanOrEqual(1);
      expect(sum.low, where).toBeGreaterThanOrEqual(0);
      expect(sum.high, where).toBeLessThanOrEqual(TALE_MAX);
      expect(b.parts.map((p) => p.n), where).toEqual(digits);
      expect(b.parts.filter((p) => p.extra).length, where).toBe(t.extra ? 1 : 0);
      expect(b.example, where).toBe(exampleOf(t.answer, n));
      // the hasty one adds the number too many as well: that sum is among the answers when it fits
      if (t.extra && sum.value + n[t.extra]! <= TALE_MAX) expect(b.options, `${where}: the sum with the number too many`).toContain(sum.value + n[t.extra]!);
    }
  });

  it('a level takes the stories of that level, and of the levels below while they are too few; a seed gives the same task again', () => {
    for (const level of [1, 2, 3, 4, 5]) {
      const own = TALES.filter((t) => t.level === level), all = talesFor(level);
      expect(all.slice(0, own.length), `level ${level}`).toEqual(own);
      expect(all.every((t) => t.level <= level), `level ${level}`).toBe(true);
      expect(all.length > own.length, `level ${level}: the levels below come in`).toBe(own.length < TALES_ENOUGH && level > 1);
      for (let i = 0; i < 50; i++) {
        const spec = generate(level, createRng(`g${level}:${i}`));
        expect(spec.type).toBe('riddle');
        expect(spec.level).toBe(level);
        expect(all.map((t) => t.id)).toContain(spec.body.id);
        expect(generate(level, createRng(`g${level}:${i}`))).toEqual(spec);
      }
    }
  });

  it('few stories keep to her numbers: the level below comes in, and the stories played last do not come again (the customer 2026-12-20)', () => {
    // her addition well ahead of her subtraction: of level 4 only the stories that add can keep to them
    const caps = { add: capOfLevel(4), sub: capOfLevel(1) };
    for (const level of [4, 5]) {
      const pool = talesFor(level, caps);
      expect(pool.length, `level ${level}`).toBeGreaterThanOrEqual(TALES_ENOUGH);
      for (let seed = 0; seed < 30; seed++) {
        const rng = createRng(`fresh${level}:${seed}`), log: { id: string }[] = [], ids: string[] = [];
        for (let i = 0; i < RECENT_TALES + 1; i++) {
          const id = generate(level, rng, caps, recentTales(log)).body.id;
          ids.push(id); log.push({ id });
        }
        expect(new Set(ids).size, `level ${level}, seed ${seed}: ${ids.join(' ')}`).toBe(ids.length);
      }
    }
    // every story played lately: one of them all the same
    const pool = talesFor(4, caps);
    expect(pool.map((t) => t.id)).toContain(freshTale(pool, createRng('all'), pool.map((t) => t.id)).id);
  });

  it('the hint: rung 1 says "read slowly" and underlines the question, rung 2 draws the numbers, rung 3 lights the answer', () => {
    const spec = generate(3, createRng('hint'));
    expect(spec.hint!.rungs.map((r) => r.key)).toEqual(['h2_note', 'h2_chain', 'h3_show']);
    expect(spec.hint!.rungs.map((r) => r.steps.map((s) => s.do))).toEqual([['readAlong', 'underlineQuestion'], ['showParts'], ['pulseAnswer']]);
    expect(spec.prompt).toBe('t_riddle');
  });
});

describe('the parents\' report names the kind (LEARN-41)', () => {
  it('a hard kind of the funny word problems is called by its name, not "a task in the world"', () => {
    expect(isSharedKey('ty_riddle')).toBe(true);
    expect(STRINGS.uk.ty_riddle).toBe('смішні задачки');
  });
});
