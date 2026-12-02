// @vitest-environment happy-dom
/**
 * The cat's bubble under the book, the parents' section and the living picture (src/ui/bubble-cover.ts): out of sight while they are open,
 * its line going on - back in its bubble when the card closes while it is still said, gone if it ended meanwhile.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { defaultSave } from '../core/save';

const IDS = ['book', 'parents', 'btnBook', 'bookClose', 'btnParents', 'btnShop', 'colTitle', 'shards', 'colStats', 'gate', 'pBody', 'pTitle', 'gateQ', 'parentsClose', 'speaker', 'bubbleText'];
type Ui = typeof import('./ui');
let ui: Ui;
let picture: typeof import('./picture');
let cover: typeof import('./bubble-cover');
const g = globalThis as Record<string, unknown>;

beforeAll(async () => {
  g.__BUILD_DATE__ = '2026-12-02'; g.__BUILD_COMMIT__ = 'abc1234';
  // the bubble before the module reads its elements (src/ui/ui.ts `el`)
  document.body.innerHTML = '<div id="bubble" class="hidden"><div id="speaker"></div><p id="bubbleText"></p></div>'
    + IDS.filter((id) => id !== 'speaker' && id !== 'bubbleText').map((id) => `<div id="${id}" class="hidden"></div>`).join('') + '<input id="gateA">';
  ui = await import('./ui');
  picture = await import('./picture');
  cover = await import('./bubble-cover');
  ui.initBook(defaultSave(), { parts: () => [], stats: () => [] }, { change() {}, reset() {}, open() {}, shop() {} });
});
afterEach(() => { vi.useRealTimers(); ui.bubble(null); for (const id of ['book', 'parents']) document.getElementById(id)!.classList.add('hidden'); for (const w of ['card', 'picture']) cover.coverBubble(w, false); document.getElementById('pictureAlive')?.remove(); });

const bubbleEl = () => document.getElementById('bubble')!;
/** Seen: not hidden by its line, and not put out of sight under a card. */
const seen = () => !bubbleEl().classList.contains('hidden') && bubbleEl().style.display !== 'none';
const click = (id: string) => document.getElementById(id)!.click();

describe('the cat\'s bubble under the book and the parents\' section', () => {
  it('out of sight while the book is open; a line still said is back when it closes, with its words', () => {
    ui.bubble('npc_next');
    const words = document.getElementById('bubbleText')!.textContent;
    expect(seen()).toBe(true);
    click('btnBook');
    expect(seen()).toBe(false);
    expect(bubbleEl().classList.contains('hidden')).toBe(false);   // not ended: only out of sight
    click('bookClose');
    expect(seen()).toBe(true);
    expect(document.getElementById('bubbleText')!.textContent).toBe(words);
  });

  it('a line that ended while the book was open does not come back', () => {
    vi.useFakeTimers();
    ui.bubble('npc_next', 1000);
    click('btnBook');
    vi.advanceTimersByTime(1500);
    click('bookClose');
    expect(seen()).toBe(false);
  });

  it('from the book to the parents\' section it stays out of sight, back when that closes; to the shop - back at once', () => {
    ui.bubble('npc_next');
    click('btnBook');
    click('btnParents');
    expect(seen()).toBe(false);
    click('parentsClose');
    expect(seen()).toBe(true);
    click('btnBook');
    click('btnShop');
    expect(seen()).toBe(true);
  });

  it('a line that starts while the book is open waits out of sight too', () => {
    click('btnBook');
    ui.bubble('npc_next');
    expect(seen()).toBe(false);
    click('bookClose');
    expect(seen()).toBe(true);
  });

  it('the living picture covers it too; opened from the book and closed, the book still covers it', () => {
    ui.bubble('npc_next');
    picture.showPicture({ image: 'pictures/x' } as Parameters<typeof picture.showPicture>[0]);
    expect(seen()).toBe(false);
    click('pictureAlive');
    expect(seen()).toBe(true);
    click('btnBook');
    picture.showPicture({ image: 'pictures/x' } as Parameters<typeof picture.showPicture>[0]);
    click('pictureAlive');
    expect(seen()).toBe(false);                            // the book is still open over it
    click('bookClose');
    expect(seen()).toBe(true);
  });
});
