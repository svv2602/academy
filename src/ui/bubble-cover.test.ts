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

describe('the bubble kept off the line of a task\'s condition (keepBubbleOff)', () => {
  const box = (top: number, bottom: number, left = 0, right = 400) => ({ top, bottom, left, right, width: right - left, height: bottom - top });
  it('is over it when it reaches down to its top across it, not when beside or above it with room', () => {
    expect(cover.bubbleOver(box(14, 84, 280, 696), box(80.6, 103.6, 254.6, 577.4))).toBe(true);   // the runner's 2026-12-12
    expect(cover.bubbleOver(box(14, 60, 280, 696), box(80.6, 103.6, 254.6, 577.4))).toBe(false);
    expect(cover.bubbleOver(box(14, 78, 280, 696), box(80.6, 103.6, 254.6, 577.4))).toBe(true);    // under the gap
    expect(cover.bubbleOver(box(14, 84, 600, 696), box(80.6, 103.6, 254.6, 577.4))).toBe(false);  // beside it
    expect(cover.bubbleOver(box(0, 0, 0, 0), box(80.6, 103.6))).toBe(false);                     // not drawn
  });

  it('puts it out of sight while it would lie over it and back once it would not, its line going on', () => {
    const cond = document.createElement('div'); document.body.appendChild(cond);
    let bottom = 84;
    const b = bubbleEl();
    b.getBoundingClientRect = () => ({ ...box(14, bottom, 280, 696), x: 280, y: 14, toJSON() {} }) as DOMRect;
    cond.getBoundingClientRect = () => ({ ...box(80.6, 103.6, 254.6, 577.4), x: 254.6, y: 80.6, toJSON() {} }) as DOMRect;
    let target: Element | null = cond;
    const stop = cover.keepBubbleOff(() => target);
    expect(b.style.visibility).toBe('hidden');
    bottom = 60; window.dispatchEvent(new Event('resize'));
    expect(b.style.visibility).toBe('');
    bottom = 84; target = null; window.dispatchEvent(new Event('resize'));
    expect(b.style.visibility).toBe('');
    target = cond; window.dispatchEvent(new Event('resize'));
    expect(b.style.visibility).toBe('hidden');
    stop();
    expect(b.style.visibility).toBe('');
    cond.remove();
  });

  it('makes its words smaller till it stands clear; with the voice off it never hides, its words as small as they go', () => {
    const cond = document.createElement('div'); document.body.appendChild(cond);
    const b = bubbleEl();
    const fit = () => Number(b.style.getPropertyValue('--fit') || 1);
    // the bubble grows down with its words: 70 px at their full size
    b.getBoundingClientRect = () => ({ ...box(14, 14 + 70 * fit(), 280, 696), x: 280, y: 14, toJSON() {} }) as DOMRect;
    cond.getBoundingClientRect = () => ({ ...box(80.6, 103.6, 254.6, 577.4), x: 254.6, y: 80.6, toJSON() {} }) as DOMRect;
    let stop = cover.keepBubbleOff(() => cond);
    expect(fit()).toBe(0.8);                       // 14 + 56 = 70 < 76.6: clear of it, seen
    expect(b.style.visibility).toBe('');
    stop();
    expect(fit()).toBe(1);
    // too long for even the smallest words (the bubble's bottom never above 90): voiced - out of sight
    b.getBoundingClientRect = () => ({ ...box(14, 90, 280, 696), x: 280, y: 14, toJSON() {} }) as DOMRect;
    stop = cover.keepBubbleOff(() => cond, () => true);
    expect(b.style.visibility).toBe('hidden');
    stop();
    // the voice off in the parents' section: the words are all she has - shown, as small as they go
    stop = cover.keepBubbleOff(() => cond, () => false);
    expect(b.style.visibility).toBe('');
    expect(fit()).toBe(cover.BUBBLE_FIT[cover.BUBBLE_FIT.length - 1]);
    stop();
    expect(fit()).toBe(1);
    cond.remove();
  });
});
