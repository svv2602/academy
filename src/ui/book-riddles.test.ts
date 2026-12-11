// @vitest-environment happy-dom
/**
 * The page «Розвʼязані задачки» of the book (PLAY-63, ./book.ts): the third page of the shelf's tab once a story is solved;
 * a tile a story (×n solved again) by pages of RIDDLE_PAGE, their numbers at the side; a tap reads the story again in
 * the line under them - nothing recorded, no star. On the page's own markup (index.html).
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
vi.mock('../core/audio', async (orig) => ({ ...(await orig<typeof import('../core/audio')>()), say: vi.fn(() => Promise.resolve()) }));
import { defaultSave, type Save } from '../core/save';
import { TALES } from '../s3/riddle-tales';
import { ALL_TALES } from '../s3/resident-tales';

const fsModule = 'node:fs';
let book: typeof import('./book');
const $ = (id: string) => document.getElementById(id)!;
const all = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];

beforeAll(async () => {
  const { readFileSync } = await import(/* @vite-ignore */ fsModule) as { readFileSync: (p: string, e: 'utf8') => string };
  document.body.innerHTML = /<body>([\s\S]*)<\/body>/.exec(readFileSync('index.html', 'utf8'))![1].replace(/<script[\s\S]*?<\/script>/g, '');
  (await import('./strings')).addStrings((await import('../s2/strings-book')).strings, false);
  book = await import('./book');
});

const open = (s: Save) => { book.bookView(true, s); };
const pages = () => all('#shelfPages button').map((b) => b.dataset.page);

describe('the page of the stories solved', () => {
  it('none solved: no page of them; one solved: the third page of the shelf, after the shelf and the changes', () => {
    const s = defaultSave();
    open(s);
    expect(pages()).not.toContain('riddles');
    s.riddlesSolved = { king_hats: 1 };
    open(s);
    expect(pages().at(-1)).toBe('riddles');
    expect(pages()[0]).toBe('shelf');
  });

  it('every story solved: a tile each in the order solved, ×n when solved again, by pages of twelve; a story struck out is not shown', () => {
    const s = defaultSave();
    s.riddlesSolved = Object.fromEntries([...TALES.map((x, i) => [x.id, i === 1 ? 3 : 1] as const), ['struck_out', 2]]);
    open(s);
    $('shelfPages').querySelector<HTMLElement>('[data-page=riddles]')!.click();
    expect($('bookShelf').dataset.page).toBe('riddles');
    const tiles = all('#riddles .tile.rid');
    expect(tiles.map((b) => b.dataset.riddle)).toEqual(TALES.map((x) => x.id));
    expect(tiles.filter((b) => !b.classList.contains('hidden'))).toHaveLength(book.RIDDLE_PAGE);
    expect(tiles[1].querySelector('.xn')?.textContent).toBe('×3');
    expect(tiles[0].querySelector('.xn')).toBeNull();
    const n = Math.ceil(TALES.length / book.RIDDLE_PAGE);
    expect(all('#riddlePages button').map((b) => b.dataset.page)).toEqual(Array.from({ length: n }, (_, i) => String(i)));
    expect($('shelfSay').textContent).toContain(`${TALES.length}`);
    all('#riddlePages button').at(-1)!.click();
    const shown = all('#riddles .tile.rid:not(.hidden)');
    expect(shown.map((b) => b.dataset.riddle)).toEqual(TALES.slice((n - 1) * book.RIDDLE_PAGE).map((x) => x.id));
    open(s);                                                     // opened again: its first page
    $('shelfPages').querySelector<HTMLElement>('[data-page=riddles]')!.click();
    expect(all('#riddles .tile.rid:not(.hidden)').map((b) => b.dataset.riddle)).toEqual(TALES.slice(0, book.RIDDLE_PAGE).map((x) => x.id));
  });

  it('a tap reads the story again in place of the tiles - the same text every time, nothing in the save changes', () => {
    const s = defaultSave();
    s.riddlesSolved = { king_hats: 1, owlets_eyes: 2 };
    open(s);
    $('shelfPages').querySelector<HTMLElement>('[data-page=riddles]')!.click();
    const before = JSON.stringify(s);
    $('riddles').querySelector<HTMLElement>('[data-riddle=king_hats]')!.click();
    const text = $('riddleText').textContent;
    expect($('bookShelf').dataset.read).toBe('1');                 // read in place of the tiles
    expect(text).toBe(book.riddleText(TALES.find((x) => x.id === 'king_hats')!));
    expect(text).toMatch(/\d/);
    $('riddleText').click();                                     // a tap on the text: back to the tiles
    expect($('bookShelf').dataset.read).toBeUndefined();
    $('riddles').querySelector<HTMLElement>('[data-riddle=king_hats]')!.click();
    expect($('riddleText').textContent).toBe(text);
    // two solved of every story, the residents' own with the shared (./book.ts counts ALL_TALES): «2 з 154», not a
    // number that only ends in the shared ones' count (it held by chance while ALL_TALES was 134)
    expect($('shelfSay').textContent).toMatch(new RegExp(`\\b2 з ${ALL_TALES.length}$`));
    expect(JSON.stringify(s)).toBe(before);
    open(s);                                                     // the book opens on the shelf again
    expect($('bookShelf').dataset.page).toBe('shelf');
  });
});
