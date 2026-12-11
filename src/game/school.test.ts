import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LESSON_TASKS, SCHOOL_CARDS, SEAL_DAYS_KEPT, lessonMode, lessonPays, noteLesson, schoolOf } from './school';
import { MEASURE_MODES } from './tasks/measure';
import type { Save } from '../core/save';

const fresh = (): Pick<Save, 'school'> => ({});

describe('the school of a world (the customer\'s «школу пробуем на море», 2026-12-11)', () => {
  it('a lesson is the three measures in their order and the hardest of them once more', () => {
    expect(LESSON_TASKS).toBe(4);
    const none = { len: 0, vol: 0, mass: 0 }, rng = () => 0.99;
    expect([0, 1, 2].map((i) => lessonMode(i, none, rng))).toEqual(['len', 'vol', 'mass']);
    expect(lessonMode(3, { len: 0, vol: 2, mass: 1 }, rng)).toBe('vol');
    expect(lessonMode(3, { len: 1, vol: 0, mass: 1 }, rng), 'of two alike the earlier').toBe('len');
    // no mistake at all: any of the three, by the game's rng
    expect(new Set([0, 0.4, 0.8].map((r) => lessonMode(3, none, () => r)))).toEqual(new Set(MEASURE_MODES));
  });

  it('the first lesson of a day pays its seal and the next card not had; the others of the day pay nothing', () => {
    const s = fresh();
    expect(schoolOf(s, 'sea')).toEqual({ days: [], lessons: 0, cards: [] });
    expect(lessonPays(s, 'sea', '2026-12-11')).toBe(true);
    expect(noteLesson(s, 'sea', '2026-12-11')).toEqual({ seal: true, card: SCHOOL_CARDS.sea[0].id });
    expect(lessonPays(s, 'sea', '2026-12-11')).toBe(false);
    expect(noteLesson(s, 'sea', '2026-12-11')).toEqual({ seal: false, card: null });
    expect(noteLesson(s, 'sea', '2026-12-12')).toEqual({ seal: true, card: SCHOOL_CARDS.sea[1].id });
    expect(s.school).toEqual({ sea: { days: ['2026-12-11', '2026-12-12'], lessons: 3, cards: [SCHOOL_CARDS.sea[0].id, SCHOOL_CARDS.sea[1].id] } });
  });

  it('every card is given once, then a sealed day gives none; a day missed takes nothing; the days kept are the last 30', () => {
    const s = fresh(), n = SCHOOL_CARDS.sea.length;
    const day = (i: number) => new Date(Date.UTC(2026, 11, 1 + 2 * i)).toISOString().slice(0, 10);
    const given = Array.from({ length: n + 3 }, (_, i) => noteLesson(s, 'sea', day(i)).card);
    expect(given.slice(0, n)).toEqual(SCHOOL_CARDS.sea.map((c) => c.id));
    expect(given.slice(n)).toEqual([null, null, null]);
    for (let i = n + 3; i < 40; i++) noteLesson(s, 'sea', day(i));
    expect(schoolOf(s, 'sea').days).toHaveLength(SEAL_DAYS_KEPT);
    expect(schoolOf(s, 'sea').days.at(-1)).toBe(day(39));
    expect(schoolOf(s, 'sea').lessons).toBe(40);
  });

  it('the six cards of the coast, each with its picture of the bank and its two lines', async () => {
    const { STRINGS: S } = await import('../ui/strings');
    const { strings: sea } = await import('../worlds/sea/strings');
    expect(SCHOOL_CARDS.sea).toHaveLength(6);
    for (const c of SCHOOL_CARDS.sea) {
      expect(c.picture).toBe(`school-sea-${c.id}`);
      expect(existsSync(new URL(`../../public/art/${c.picture}.webp`, import.meta.url)), c.picture).toBe(true);
      expect(S.uk[`card_${c.id}` as keyof typeof S.uk], c.id).toBeTruthy();
      expect(S.uk[`card_${c.id}_fact` as keyof typeof S.uk], c.id).toBeTruthy();
      // Pantsyr tells the card as he gives it: the fact of the book, word for word, after its name
      const told = (sea.table.uk as Record<string, string>)[`pantsyr_card_${c.id}`];
      expect(told, c.id).toBe(`Це ${(S.uk[`card_${c.id}` as keyof typeof S.uk] as string).toLowerCase()}. ${S.uk[`card_${c.id}_fact` as keyof typeof S.uk]}`);
      expect(sea.spoken, c.id).toHaveProperty(`pantsyr_card_${c.id}`);
    }
  });
});
