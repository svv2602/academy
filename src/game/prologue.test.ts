// @vitest-environment happy-dom
/** The prologue «Ліра» at "Play" (./prologue.ts): only for the new heroine, once, never waiting long for its pack. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Game } from './context';

const play = vi.fn(async () => 'end' as const);
vi.mock('./story', () => ({ createStoryPlayer: () => ({ play, log: [], stories: [] }) }));
vi.mock('../ui/strings', () => ({ addStrings: vi.fn() }));
vi.mock('../core/voice', () => ({ packClips: vi.fn() }));

const pack = { strings: { id: 'prologue', table: { uk: {} }, spoken: {} }, clips: [], story: { id: 'story_prologue', icon: '🏡', title: 'prologue_title', shots: [] } };
const game = (flags: Record<string, boolean> = {}) => ({ save: { worlds: { fairy: { flags } } }, persist: vi.fn(), busy: false }) as unknown as Game;
const load = async () => { vi.resetModules(); return import('./prologue'); };

describe('the prologue at "Play"', () => {
  beforeEach(() => { play.mockClear(); vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('none without the new heroine: its pack is not even asked for', async () => {
    const m = await load(), bring = vi.fn(async () => {});
    expect(await m.prologueAtPlay(game(), bring, false)).toBe(false);
    expect(bring).not.toHaveBeenCalled();
    expect(play).not.toHaveBeenCalled();
  });

  it('shown once: marked seen as it starts, in the first world\'s part of the save', async () => {
    const m = await load(), g = game();
    m.joinPrologue(pack as never);
    expect(await m.prologueAtPlay(g, async () => {}, true)).toBe(true);
    expect(g.save.worlds.fairy.flags.story_prologue).toBe(true);
    expect(g.persist).toHaveBeenCalled();
    expect(await m.prologueAtPlay(g, async () => {}, true)).toBe(false);
    expect(play).toHaveBeenCalledTimes(1);
  });

  it('the pack not here: the game goes on after PACK_WAIT_MS at most, nothing marked; the next launch shows it', async () => {
    const m = await load(), g = game();
    const at = m.prologueAtPlay(g, () => new Promise(() => {}), true);
    await vi.advanceTimersByTimeAsync(m.PACK_WAIT_MS);
    expect(await at).toBe(false);
    expect(m.prologueSeen(g.save)).toBe(false);
    m.joinPrologue(pack as never);
    expect(await m.prologueAtPlay(g, async () => {}, true)).toBe(true);
  });

  it('the book offers it only once seen, with the pack here and the new heroine', async () => {
    const m = await load();
    m.joinPrologue(pack as never);
    expect(m.prologueInBook(game(), true)).toBeNull();
    expect(m.prologueInBook(game({ story_prologue: true }), false)).toBeNull();
    expect(m.prologueInBook(game({ story_prologue: true }), true)?.id).toBe('story_prologue');
  });
});
