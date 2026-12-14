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

describe('a new game that starts at home: the prologue in parts on her way', () => {
  beforeEach(() => { play.mockClear(); vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  const full = { ...pack.story, shots: Array.from({ length: 10 }, (_, i) => ({ image: `f${i + 1}`, zoom: i % 2 ? 'out' : 'in', pan: [0, 0] })) };

  it('no whole at "Play"; each part once, marked as it starts; the tenth frame and the first two in none', async () => {
    const m = await load(), g = game();
    m.joinPrologue({ ...pack, story: full } as never);
    expect(m.startPrologueAtHome(g)).toBe(true);
    expect(m.prologueSeen(g.save) && m.prologueAtHome(g.save)).toBe(true);
    expect(await m.prologueAtPlay(g, async () => {})).toBe(false);
    for (const part of ['bridge', 'tree', 'arch'] as const) {
      expect(await m.playProloguePart(g, part)).toBe(true);
      expect(g.save.worlds.fairy.flags[m.partFlag(part)]).toBe(true);
      expect(await m.playProloguePart(g, part)).toBe(false);
    }
    expect(play.mock.calls.map((c) => (c as unknown[])[0])).toEqual(['story_prologue_bridge', 'story_prologue_tree', 'story_prologue_arch']);
    const frames = Object.values(m.PROLOGUE_PARTS).flat();
    expect(frames).toEqual([2, 3, 4, 5, 6, 7, 8]);
    expect(m.partStory(full as never, 'bridge').shots.map((s) => [s.image, s.zoom])).toEqual([['f3', 'in'], ['f4', 'out']]);
  });

  it('a save that saw the whole is not marked, and plays no part; nor does one started in the world', async () => {
    const m = await load(), seen = game({ story_prologue: true }), plain = game();
    m.joinPrologue({ ...pack, story: full } as never);
    expect(m.startPrologueAtHome(seen)).toBe(false);
    expect(await m.playProloguePart(seen, 'tree')).toBe(false);
    expect(await m.playProloguePart(plain, 'tree')).toBe(false);
    expect(play).not.toHaveBeenCalled();
  });

  it('a part waits PACK_WAIT_MS at most for the pack, nothing marked without it', async () => {
    const m = await load(), g = game();
    m.bringPrologueEarly(g.save, () => new Promise(() => {}), () => true);
    m.startPrologueAtHome(g);
    const at = m.playProloguePart(g, 'bridge');
    await vi.advanceTimersByTimeAsync(m.PACK_WAIT_MS);
    expect(await at).toBe(false);
    expect(g.save.worlds.fairy.flags[m.partFlag('bridge')]).toBeUndefined();
  });

  it('the pack is asked for early while a part waits, not once all are seen', async () => {
    const m = await load(), g = game();
    m.startPrologueAtHome(g);
    const bring = vi.fn(async () => {});
    expect(m.bringPrologueEarly(g.save, bring, () => true)).toBe(true);
    for (const p of ['bridge', 'tree', 'arch'] as const) g.save.worlds.fairy.flags[m.partFlag(p)] = true;
    expect(m.bringPrologueEarly(g.save, bring, () => true)).toBe(false);
  });

  it('the glade\'s wicket reads «До Дерева» only until the bridge is seen, and only in a game started at home', async () => {
    const m = await load(), home = game(), plain = game({ story_prologue: true });
    m.startPrologueAtHome(home);
    expect(m.wicketToTree(home.save)).toBe(true);
    expect(m.wicketToTree(plain.save)).toBe(false);
    home.save.worlds.fairy.flags[m.partFlag('bridge')] = true;
    expect(m.wicketToTree(home.save)).toBe(false);
  });

  it('the book of a save that started at home shows the frames 3-9', async () => {
    const m = await load(), g = game();
    m.joinPrologue({ ...pack, story: full } as never);
    m.startPrologueAtHome(g);
    m.prologueInBook(g as never)!.play();
    await vi.advanceTimersByTimeAsync(0);
    expect(play).toHaveBeenCalledWith('story_prologue');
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
