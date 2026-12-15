// @vitest-environment happy-dom
/** The book opens with any world of the registry on its shelf, also one with no line of its own and no picture (the probe world of a test build). */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { defaultSave } from '../core/save';
import { knowWorlds } from '../game/artifacts';

vi.mock('../core/audio', async (orig) => ({ ...(await orig<typeof import('../core/audio')>()), say: vi.fn(() => Promise.resolve()) }));

const fsModule = 'node:fs';
let book: typeof import('./book');

beforeAll(async () => {
  const { readFileSync } = await import(/* @vite-ignore */ fsModule) as { readFileSync: (p: string, e: 'utf8') => string };
  document.body.innerHTML = /<body>([\s\S]*)<\/body>/.exec(readFileSync('index.html', 'utf8'))![1].replace(/<script[\s\S]*?<\/script>/g, '');
  const strings = await import('./strings'), { strings: bookStrings } = await import('../s2/strings-book');
  strings.addStrings(bookStrings, false);
  book = await import('./book');
});
afterEach(() => { book.bookView(false, defaultSave()); knowWorlds([]); });

describe('a world without its own line on the shelf', () => {
  it('opens the book, its tile carries the id of the world, the plate under the tiles too', () => {
    knowWorlds([{ id: 'fairy', shelf: 0 }, { id: 'nameless', shelf: 1, test: true }]);
    const s = defaultSave();
    s.worlds.nameless = { quests: {}, final: false, starsTaken: [], flags: {}, pos: null };
    expect(() => book.bookView(true, s)).not.toThrow();
    const tile = document.querySelector<HTMLElement>('#shelf [data-world="nameless"]');
    expect(tile?.querySelector('.wn')?.textContent).toBe('nameless');
    // the second place picked: the plate names the world as well
    tile!.click();
    expect(document.getElementById('shelfSay')!.textContent).toBeTruthy();
  });

  it('opens with a world that has no picture, no crystals (an empty folk), no collect and no secrets, played or never entered', () => {
    for (const folk of [undefined, {}] as const) for (const entered of [true, false]) {
      knowWorlds([{ id: 'fairy', shelf: 0 }, { id: 'bare', shelf: 1, folk, secrets: [], place: true }, { id: 'reserve', shelf: 2, folk }]);
      const s = defaultSave();
      if (entered) s.worlds.bare = { quests: {}, final: true, starsTaken: [], flags: {}, pos: null };
      expect(() => book.bookView(true, s)).not.toThrow();
      document.querySelector<HTMLElement>('#shelf [data-world="bare"]')?.click();
      expect(document.getElementById('shelfSay')!.innerHTML).not.toMatch(/NaN|undefined/);
      book.bookView(false, s);
    }
  });
});
