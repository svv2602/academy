/**
 * The cat's own hints of the deeds of the reserve (./words.ts `ownHints`): one a rung in their order, the last kept for
 * the rungs after it; each deed's three are spoken lines of the world. The walkthrough does not err three times at a
 * deed, so the third rung is held here (tools/reserve-grey.mjs UNHEARD_OK).
 */
import { describe, expect, it, vi } from 'vitest';
import { strings } from './strings';
import { MAGIC_WORDS, magicWords, ownHints } from './words';

vi.mock('../../core/audio', async (orig) => ({ ...(await orig<object>()), sfx: vi.fn() }));

const { CLOCK_HINTS } = await import('./feeding');
const { RINK_HINTS } = await import('./rink');
const { SCALES_HINTS } = await import('./scales');
const { TRACKS_HINTS } = await import('./tracks');

describe('the cat\'s own hints of the deeds', () => {
  it('one a rung in order, the last kept after them; the rest of the hooks the same', () => {
    const hint = vi.fn(), praise = vi.fn();
    const hooks = ownHints({ hint, praise } as never, SCALES_HINTS);
    for (let i = 0; i < 5; i++) hooks.hint('h_shared' as never);   // the shared key it is called with is replaced
    expect(hint.mock.calls.map((c) => c[0])).toEqual([...SCALES_HINTS, SCALES_HINTS[2], SCALES_HINTS[2]]);
    expect((hooks as unknown as { praise: unknown }).praise).toBe(praise);
  });
  it('three to each deed, every one a spoken line of the world', () => {
    const spoken: Record<string, string> = strings.spoken;
    for (const list of [CLOCK_HINTS, RINK_HINTS, SCALES_HINTS, TRACKS_HINTS]) {
      expect(list).toHaveLength(3);
      for (const k of list) expect(spoken[k], k).toBeTruthy();
    }
  });
});

describe('the words of the magic of the feathers', () => {
  it('every step passed is said, in order, even two feathers in one frame', () => {
    expect(magicWords(0, 1)).toEqual(['reserve_magic_1']);
    expect(magicWords(1, 2)).toEqual([]);
    expect(magicWords(0, 3)).toEqual(['reserve_magic_1', 'reserve_magic_3']);
    expect(magicWords(2, 5)).toEqual(['reserve_magic_3', 'reserve_magic_5']);
    expect(magicWords(0, 5)).toEqual(['reserve_magic_1', 'reserve_magic_3', 'reserve_magic_5']);
    expect(magicWords(5, 5)).toEqual([]);
  });
  it('each a spoken line of the world', () => {
    const spoken: Record<string, string> = strings.spoken;
    for (const [, k] of MAGIC_WORDS) expect(spoken[k], k).toBeTruthy();
  });
});
