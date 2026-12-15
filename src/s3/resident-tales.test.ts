import { describe, expect, it } from 'vitest';
import { ALL_TALES, RESIDENT_TALES, residentTale } from './resident-tales';
import { NOUNS, TALES, holds, placesOf, sumOf, tell, type Slot } from './riddle-tales';

/** The largest number of each level (one action within 10 on level 1, 20 above). */
const LIMIT: Record<number, number> = { 1: 10, 2: 20, 3: 20, 4: 20 };

/** Every draw of a story's numbers its ranges and conditions allow. */
function draws(t: (typeof RESIDENT_TALES)[number]) {
  let all: Partial<Record<Slot, number>>[] = [{}];
  for (const [k, [lo, hi]] of Object.entries(t.range) as [Slot, readonly [number, number]][]) {
    all = all.flatMap((c) => Array.from({ length: hi - lo + 1 }, (_, i) => ({ ...c, [k]: lo + i })));
  }
  return all.filter((c) => (t.when ?? []).every((w) => holds(w, c)));
}

describe('the residents\' own stories (item 1 «житель — одна задача», texts accepted 2026-12-11)', () => {
  it('four entries a resident: levels 1 and 2 of one text, 3 with a number too many, 4 of two actions; ids <who>_own_<level>', () => {
    const who = [...new Set(RESIDENT_TALES.map((t) => t.who))];
    expect(who).toHaveLength(30);
    for (const w of who) {
      const mine = RESIDENT_TALES.filter((t) => t.who === w);
      expect(mine.map((t) => t.level), w).toEqual([1, 2, 3, 4]);
      expect(mine.map((t) => t.id), w).toEqual([1, 2, 3, 4].map((l) => `${w}_own_${l}`));
      expect(mine[0].uk, w).toBe(mine[1].uk);
      expect(mine.map((t) => t.kind), w).toEqual(['one', 'one', 'extra', 'two']);
      expect(mine[2].extra, w).toBe('c');
      expect(residentTale(w, 3)).toBe(mine[2]);
    }
    expect(residentTale('unicorn', 5)).toBeNull();
    expect(new Set(ALL_TALES.map((t) => t.id)).size).toBe(ALL_TALES.length);
    expect(TALES.some((t) => t.id.includes('_own_'))).toBe(false);
  });
  it('every draw of its numbers: within the level, the answer above 0, each word in its form, no sentence starts with a number, one question at the end', () => {
    for (const t of RESIDENT_TALES) {
      const slots = placesOf(t.uk).map((p) => p.slot);
      expect(new Set(slots).size, t.id).toBe(slots.length);
      expect(Object.keys(t.range).sort(), t.id).toEqual([...slots].sort());
      // mertsal_own_1 and its second step (the customer's text of 2026-12-15) write a bare number before «вогників»: the stories whose numbers carry no word of NOUNS
      // ... and it holds because the number before «вогників» is never below 5 (the form of 5 and more): narrowed to 2-4 it would need a word
      if (t.id === 'mertsal_own_1' || t.id === 'mertsal_own_2') expect(t.range.a?.[0] ?? 0, `${t.id}: a before «вогників»`).toBeGreaterThanOrEqual(5);
      for (const p of placesOf(t.uk)) if (t.id !== 'mertsal_own_1' && t.id !== 'mertsal_own_2') expect(p.word && NOUNS[p.word], `${t.id}: ${p.word}`).toBeTruthy();
      for (const s of slots) expect(t.emoji?.[s], `${t.id}: ${s}`).toBeTruthy();
      expect(t.uk.trim().endsWith('?'), t.id).toBe(true);
      expect(t.uk.match(/\?/g), t.id).toHaveLength(1);
      const all = draws(t);
      expect(all.length, t.id).toBeGreaterThan(0);
      for (const c of all) {
        const s = sumOf(t.answer, c);
        expect(s.low >= 1 && s.value >= 1 && Math.max(...(Object.values(c) as number[]), s.high) <= LIMIT[t.level], `${t.id} ${JSON.stringify(c)}`).toBe(true);
        for (const sentence of tell(t.uk, 'uk', c).split(/(?<=[.?!][»”]?)\s+/)) expect(/^\d/.test(sentence), `${t.id}: ${sentence}`).toBe(false);
      }
    }
  });
});
