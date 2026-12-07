// @vitest-environment happy-dom
/**
 * What is new in the book (./book-new.ts, ./book.ts): the keys of what it shows; the first opening takes in all she has
 * quietly; a thing got after it is new - a dot on the button of the book and on its tab -, the book opens where the newest
 * lies (the page of its tile too) and lights it; shown once its tab and page are open, not before; a damaged field is
 * none; on the page's own markup (index.html).
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { defaultSave, defaultWorld, loadSave, type Save } from '../core/save';
import { CHANGES } from '../game/changes';
import { setMark } from '../game/marks';
import { firstOf, freshOf, markSeen, onPage, seenOf, takeIn, type BookThing } from './book-new';

vi.mock('../core/audio', async (orig) => ({ ...(await orig<typeof import('../core/audio')>()), say: vi.fn(() => Promise.resolve()) }));

const fsModule = 'node:fs';
let book: typeof import('./book');
let ach: typeof import('../game/achievements');
const q = (sel: string) => document.querySelector<HTMLElement>(sel);

beforeAll(async () => {
  const { readFileSync } = await import(/* @vite-ignore */ fsModule) as { readFileSync: (p: string, e: 'utf8') => string };
  const page = readFileSync('index.html', 'utf8');
  document.body.innerHTML = /<body>([\s\S]*)<\/body>/.exec(page)![1].replace(/<script[\s\S]*?<\/script>/g, '');
  const strings = await import('./strings'), { strings: bookStrings } = await import('../s2/strings-book');
  strings.addStrings(bookStrings, false);
  book = await import('./book');
  ach = await import('../game/achievements');
});
afterEach(() => { book.bookView(false, defaultSave()); });

const thing = (key: string, tab: BookThing['tab'], o: Partial<BookThing> = {}): BookThing => ({ key, tab, ...o });

describe('the rules of the new (pure)', () => {
  it('the first opening takes in all quietly; then what came after is new, and shown once written', () => {
    const s: Pick<Save, 'bookSeen'> = {};
    const before = [thing('ach:a', 'ach'), thing('pet:fawn', 'pets')];
    expect(freshOf(s, before)).toEqual([]);                       // nothing new before the first opening
    expect(takeIn(s, before)).toBe(true);
    expect(takeIn(s, before)).toBe(false);                        // once
    const after = [...before, thing('find:fairy:3', 'collect', { page: 'sets' })];
    expect(freshOf(s, after).map((x) => x.key)).toEqual(['find:fairy:3']);
    expect(markSeen(s, after.slice(2))).toBe(true);
    expect(markSeen(s, after.slice(2))).toBe(false);
    expect(freshOf(s, after)).toEqual([]);
  });
  it('the book opens on an achievement first, the newest of them; then a pet, the shelf, the picture, the finds, …', () => {
    const list = [thing('word:cat', 'words'), thing('rid:x', 'shelf', { page: 'riddles' }), thing('find:fairy:1', 'collect', { page: 'sets' }),
      thing('art:fairy', 'shelf', { page: 'shelf' }), thing('pet:fawn', 'pets'), thing('ach:old', 'ach', { at: 1 }), thing('ach:new', 'ach', { at: 9 })];
    expect(firstOf(list)?.key).toBe('ach:new');
    expect(firstOf(list.slice(0, 5))?.key).toBe('pet:fawn');
    expect(firstOf(list.slice(0, 4))?.key).toBe('art:fairy');
    expect(firstOf(list.slice(0, 3))?.key).toBe('find:fairy:1');
    expect(firstOf(list.slice(0, 2))?.key).toBe('rid:x');
    expect(firstOf([])).toBeNull();
  });
  it('a thing lies on its tab, its page and its numbered page', () => {
    const x = thing('rid:x', 'shelf', { page: 'riddles', sub: 1 });
    expect(onPage(x, 'shelf', 'riddles', 1)).toBe(true);
    expect(onPage(x, 'shelf', 'riddles', 0)).toBe(false);
    expect(onPage(x, 'shelf', 'shelf')).toBe(false);
    expect(onPage(thing('pet:fawn', 'pets'), 'pets')).toBe(true);
  });
  it('a damaged field is none; what is not text dropped on reading; an old save reads without it, one with it keeps it', () => {
    expect(seenOf({ bookSeen: 'x' as unknown as string[] }).size).toBe(0);
    const s = defaultSave(), read = (x: unknown) => { localStorage.setItem('amw-save', JSON.stringify(x)); return loadSave().bookSeen; };
    expect(read(s)).toBeUndefined();
    expect(read({ ...s, bookSeen: ['ach:a', 7, 'ach:a', null, 'pet:x'] })).toEqual(['ach:a', 'pet:x']);
    localStorage.clear();
  });
});

describe('the book opens where the new thing lies', () => {
  /** A save the book has opened once (all taken in), then the achievement of `n`-th place earned. */
  function earned(n: number): { s: Save; id: string } {
    const s = defaultSave();
    s.shelfSeen = true;
    book.bookView(true, s); book.bookView(false, s);
    expect(s.bookSeen).toEqual([]);
    const id = ach.ACHIEVEMENTS[n].id;
    s.achievements[id] = 1000;
    return { s, id };
  }
  it('an achievement got: a dot on the button; the book on its tab and page, its tile lit; shown then - the dots go', () => {
    const { s, id } = earned(book.ACH_PAGE + 1);                 // on the second page of the achievements
    book.refreshBookDot(s);
    expect(q('#btnBook')!.classList.contains('news')).toBe(true);
    book.bookView(true, s);
    expect(book.bookState.tab).toBe('ach');
    expect(book.bookState.opensOn).toBe(`ach:${id}`);
    expect(q('#achPages [data-page="1"]')!.classList.contains('sel')).toBe(true);
    expect(q(`#achs [data-id=${id}]`)!.classList.contains('new')).toBe(true);
    expect(s.bookSeen).toContain(`ach:${id}`);
    expect(q('#bookTabs [data-tab=ach]')!.classList.contains('fresh')).toBe(false);
    book.bookView(false, s);
    expect(q('#btnBook')!.classList.contains('news')).toBe(false);
    // the next opening: nothing new, the shelf, nothing lit
    book.bookView(true, s);
    expect(book.bookState.tab).toBe('shelf');
    expect(document.querySelectorAll('#book .new').length).toBe(0);
  });
  it('two new things: the book opens on the first; the other\'s tab keeps its dot until it is opened', async () => {
    const { s } = earned(0);
    s.worlds.fairy = { ...s.worlds.fairy, flags: { ...(s.worlds.fairy?.flags ?? {}), pet: true } } as Save['worlds'][string];
    book.bookView(true, s);
    expect(book.bookState.tab).toBe('ach');
    expect(q('#bookTabs [data-tab=pets]')!.classList.contains('fresh')).toBe(true);
    expect(s.bookSeen!.some((k) => k.startsWith('pet:'))).toBe(false);
    q('#bookTabs [data-tab=pets]')!.click();
    expect(s.bookSeen!.some((k) => k.startsWith('pet:'))).toBe(true);
    expect(q('#bookTabs [data-tab=pets]')!.classList.contains('fresh')).toBe(false);
    expect(q('#pets [data-pet=fawn]')!.classList.contains('new')).toBe(true);
  });
  it('a game played before this: its first opening lights nothing and shows the shelf', () => {
    const s = defaultSave();
    s.shelfSeen = true;
    s.achievements[ach.ACHIEVEMENTS[0].id] = 5;
    book.bookView(true, s);
    expect(book.bookState.tab).toBe('shelf');
    expect(s.bookSeen).toEqual([`ach:${ach.ACHIEVEMENTS[0].id}`]);
    expect(document.querySelectorAll('#book .new').length).toBe(0);
  });
  it('every world been to: the changes by pages of CHANGE_PAGE; a new one on the second page opens the book there, lit', () => {
    const { s } = earned(0);
    delete s.achievements[ach.ACHIEVEMENTS[0].id];
    for (const w of new Set(CHANGES.map((r) => r.world))) s.worlds[w] ??= defaultWorld();
    book.bookView(true, s); book.bookView(false, s);                 // nothing new yet: the silhouettes are not things
    expect(CHANGES.length).toBeGreaterThan(book.CHANGE_PAGE);
    setMark(s.worlds.hub, 'tree', 'bloomed', '2026-01-01');          // the last row - on the last page
    book.bookView(true, s);
    const last = Math.ceil(document.querySelectorAll('#changes .tile').length / book.CHANGE_PAGE) - 1;
    expect(last).toBeGreaterThan(0);
    expect([book.bookState.tab, book.shelfPages.page(), book.changePages.page()]).toEqual(['shelf', 'changes', last]);
    const tile = q('#changes [data-change="hub/tree"]')!;
    expect(tile.classList.contains('new')).toBe(true);
    expect(tile.classList.contains('hidden')).toBe(false);
    expect(q(`#changePages [data-page="${last}"]`)!.classList.contains('sel')).toBe(true);
    const shown = [...document.querySelectorAll('#changes .tile')].filter((x) => !x.classList.contains('hidden'));
    expect(shown.length).toBeLessThanOrEqual(book.CHANGE_PAGE);
    expect(document.querySelectorAll('#changePages button').length).toBe(Math.ceil(document.querySelectorAll('#changes .tile').length / book.CHANGE_PAGE));
    expect(s.bookSeen).toContain('chg:hub/tree:1');
    q('#changePages [data-page="0"]')!.click();
    expect(q('#changes [data-change="hub/tree"]')!.classList.contains('hidden')).toBe(true);
  });
  it('a thing on another numbered page is shown when that page is opened by its button, not before', () => {
    const { s, id } = earned(book.ACH_PAGE + 1);                 // on the second page, got earlier
    s.achievements[id] = 1;
    const first = ach.ACHIEVEMENTS[0].id;
    s.achievements[first] = 2000;                                    // the newest, on the first page: the book opens there
    book.bookView(true, s);
    expect([book.bookState.opensOn, s.bookSeen!.includes(`ach:${id}`)]).toEqual([`ach:${first}`, false]);
    expect(q('#bookTabs [data-tab=ach]')!.classList.contains('fresh')).toBe(true);
    q('#achPages [data-page="1"]')!.click();
    expect(s.bookSeen).toContain(`ach:${id}`);
    expect(q(`#achs [data-id=${id}]`)!.classList.contains('new')).toBe(true);
    expect(q('#bookTabs [data-tab=ach]')!.classList.contains('fresh')).toBe(false);
  });
});
