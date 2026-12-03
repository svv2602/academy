import { describe, expect, it } from 'vitest';
import { DELIVERED, LETTER_ISLANDS, delivers, lastLetter, letterDue, letterMark, picturePost, type LetterIsland, type LetterMark } from './letter-rule';

const marks = (o: Record<string, unknown>) => (k: string) => (o[k] ?? null) as LetterMark | null;
const sent = (days: Partial<Record<LetterIsland, string>>) =>
  marks(Object.fromEntries(Object.entries(days).map(([i, day]) => [letterMark(i as LetterIsland), { v: DELIVERED, day }])));

describe('Chirika\'s letter by a picture (PLAY-51)', () => {
  it('the three islands with a bridge from the crossing and a picture, not the dragon\'s', () => {
    expect([...LETTER_ISLANDS]).toEqual(['mills', 'pier', 'observatory']);
    expect(letterMark('pier')).toBe('letter_pier');
  });

  it('no letter before her chain is done', () => {
    expect(letterDue(false, sent({}), '2026-12-04')).toBeNull();
    expect(letterDue(true, sent({}), '2026-12-04')).toBe('mills');
  });

  it('the three in turn, one a day', () => {
    const days: Partial<Record<LetterIsland, string>> = {};
    const order: string[] = [];
    for (const day of ['2026-12-04', '2026-12-05', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']) {
      const to = letterDue(true, sent(days), day)!;
      order.push(to);
      days[to] = day;
      expect(letterDue(true, sent(days), day), `one a day: ${day}`).toBeNull();
    }
    expect(order).toEqual(['mills', 'pier', 'observatory', 'mills', 'pier', 'observatory', 'mills']);
  });

  it('an island with none goes first; then the oldest; equal days by the order', () => {
    expect(letterDue(true, sent({ mills: '2026-12-04' }), '2026-12-05')).toBe('pier');
    expect(letterDue(true, sent({ mills: '2026-12-04', observatory: '2026-12-01' }), '2026-12-05')).toBe('pier');
    expect(letterDue(true, sent({ mills: '2026-12-04', pier: '2026-12-02', observatory: '2026-12-03' }), '2026-12-05')).toBe('pier');
    expect(letterDue(true, sent({ mills: '2026-12-03', pier: '2026-12-03', observatory: '2026-12-03' }), '2026-12-05')).toBe('mills');
  });

  it('a damaged mark reads as none', () => {
    for (const bad of [{ v: 'eaten', day: '2026-12-04' }, { v: DELIVERED, day: '' }, { v: DELIVERED }, 'x', 7]) {
      const m = marks({ [letterMark('mills')]: bad });
      expect(lastLetter(m, 'mills'), JSON.stringify(bad)).toBeNull();
      expect(letterDue(true, m, '2026-12-04')).toBe('mills');
    }
  });

  it('the post of pictures only while she carries it and no task of a signpost stands (the shared post)', () => {
    expect(picturePost(true, false)).toBe(true);
    expect(picturePost(true, true), 'Pip\'s request or a scroll: their words, the letter waits').toBe(false);
    expect(picturePost(false, false)).toBe(false);
    expect(picturePost(false, true)).toBe(false);
  });

  it('only its own island\'s mailbox takes the letter', () => {
    expect(delivers('pier', 'pier')).toBe(true);
    expect(delivers('pier', 'mills')).toBe(false);
    expect(delivers(null, 'mills')).toBe(false);
  });
});
