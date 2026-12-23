// The word of a world waking (./magic.ts magicWordDue): each once, by the parts back; none once the finale is played.
import { describe, expect, it } from 'vitest';
import { magicWordDue } from './magic';

const LINES = { 1: 'a', 3: 'b', 5: 'c' };
describe('the word of a world waking', () => {
  it('the first not told of the parts back; every one told - none', () => {
    const told = new Set<number>();
    const due = (back: number, final = false) => magicWordDue(LINES, back, (n) => told.has(n), final);
    expect([due(0), due(1), due(2)]).toEqual([undefined, 1, 1]);
    told.add(1);
    expect([due(2), due(4), due(5)]).toEqual([undefined, 3, 3]);
    told.add(3);
    expect(due(5)).toBe(5);
    expect(due(5, true)).toBeUndefined();        // the finale came first: «от-от засміється» is no longer so
  });
  it.each(['sweet', 'sea'])('%s asks it with its finale', (w) => {
    const src = (import.meta.glob('../worlds/*/index.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)[`../worlds/${w}/index.ts`];
    expect(src).toMatch(/magicWordDue\(MAGIC_LINES, back\(\), .*, ws\.final\)/);
  });
});
