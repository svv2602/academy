// @vitest-environment happy-dom
/** The prologue «Ліра» at "Play" (./prologue.ts): once, never waiting long for its pack. */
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

  it('shown once: marked seen as it starts, in the first world\'s part of the save', async () => {
    const m = await load(), g = game();
    m.joinPrologue(pack as never);
    expect(await m.prologueAtPlay(g, async () => {})).toBe(true);
    expect(g.save.worlds.fairy.flags.story_prologue).toBe(true);
    expect(g.persist).toHaveBeenCalled();
    expect(await m.prologueAtPlay(g, async () => {})).toBe(false);
    expect(play).toHaveBeenCalledTimes(1);
  });

  it('the pack not here: the game goes on after PACK_WAIT_MS at most, nothing marked; the next launch shows it', async () => {
    const m = await load(), g = game();
    const at = m.prologueAtPlay(g, () => new Promise(() => {}));
    await vi.advanceTimersByTimeAsync(m.PACK_WAIT_MS);
    expect(await at).toBe(false);
    expect(m.prologueSeen(g.save)).toBe(false);
    m.joinPrologue(pack as never);
    expect(await m.prologueAtPlay(g, async () => {})).toBe(true);
  });

  it('the book offers it only once seen, with the pack here', async () => {
    const m = await load();
    m.joinPrologue(pack as never);
    expect(m.prologueInBook(game())).toBeNull();
    expect(m.prologueInBook(game({ story_prologue: true }))?.id).toBe('story_prologue');
  });
});

describe('the pack of the prologue asked for as the start screen shows', () => {
  it('a save that has not seen it asks at once; one that has, or the data saver, asks for nothing', async () => {
    const m = await load();
    const bring = vi.fn(async () => 'ready');
    expect(m.bringPrologueEarly(game().save, bring, () => true)).toBe(true);
    expect(bring).toHaveBeenCalledTimes(1);
    expect(m.bringPrologueEarly(game({ [m.PROLOGUE_ID]: true }).save, bring, () => true)).toBe(false);
    expect(m.bringPrologueEarly(game().save, bring, () => false)).toBe(false);
    expect(bring).toHaveBeenCalledTimes(1);
  });

  it('a failed download says nothing: the game goes on, "Play" asks again', async () => {
    const m = await load();
    const bring = vi.fn(() => Promise.reject(new Error('no network')));
    expect(m.bringPrologueEarly(game().save, bring, () => true)).toBe(true);
    await Promise.resolve();
  });

  it('src/main.ts asks for it once the save is read, with the loader of the pack and the data saver', async () => {
    const MAIN = (import.meta.glob('../main.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)['../main.ts'];
    expect(MAIN).toContain('bringPrologueEarly(save, bringPrologue, () => mayDownload());');
    expect(MAIN.indexOf('const save = loadSave();')).toBeLessThan(MAIN.indexOf('bringPrologueEarly(save'));
  });
});
