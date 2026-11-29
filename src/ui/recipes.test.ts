// @vitest-environment happy-dom
/**
 * «Рецепти» (the cauldron made more seen, the customer's word of 2026-11-28; src/ui/book.ts): the second page of the
 * tab of the collections - the recipes of the open worlds only, brewed once in colour, not yet the potion a silhouette,
 * and the line under it counts the brewed. On the page's own markup (index.html).
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import { shownRecipes } from '../game/cauldron';
import { strings as bookStrings } from '../s2/strings-book';

vi.mock('../core/audio', async (orig) => ({ ...(await orig<typeof import('../core/audio')>()), say: vi.fn(() => Promise.resolve()) }));

const fsModule = 'node:fs';
let book: typeof import('./book');
let strings: typeof import('./strings');
const $ = (id: string) => document.getElementById(id)!;
const q = (sel: string) => document.querySelector<HTMLElement>(sel)!;

beforeAll(async () => {
  const { readFileSync } = await import(/* @vite-ignore */ fsModule) as { readFileSync: (p: string, e: 'utf8') => string };
  const page = readFileSync('index.html', 'utf8');
  document.body.innerHTML = /<body>([\s\S]*)<\/body>/.exec(page)![1].replace(/<script[\s\S]*?<\/script>/g, '');
  strings = await import('./strings');
  strings.addStrings(bookStrings, false);
  book = await import('./book');
});
beforeEach(() => strings.setLang('uk'));
afterEach(() => { q('#collectPages [data-page=sets]')?.click(); book.bookView(false, defaultSave()); });

const W = { quests: {}, final: false, starsTaken: [], flags: {}, pos: null };
const inWorlds = (...ids: string[]): Save => { const s = defaultSave(); s.worlds = Object.fromEntries(ids.map((w) => [w, { ...W }])) as never; return s; };
const tiles = () => [...document.querySelectorAll<HTMLElement>('#recipes .recipe')];
const open = (s: Save) => { book.bookView(true, s); q('#bookTabs [data-tab=collect]').click(); };

describe('the page «Рецепти» of the book', () => {
  it('two pages by the tab of the collections; the recipes of the open worlds, brewed in colour, the rest silhouettes', () => {
    const s = inWorlds('fairy'); s.brewed = ['jump'];
    open(s);
    expect([...document.querySelectorAll<HTMLElement>('#collectPages button')].map((b) => b.dataset.page)).toEqual(['sets', 'recipes']);
    expect($('recipes').classList.contains('hidden')).toBe(true);      // the collections first
    q('#collectPages [data-page=recipes]').click();
    expect(book.collectState.page()).toBe('recipes');
    expect($('collect').classList.contains('hidden')).toBe(true);
    expect($('recipes').classList.contains('hidden')).toBe(false);
    const shown = shownRecipes(s);
    expect(tiles().map((d) => d.dataset.recipe)).toEqual(shown.map((r) => r.id));
    expect(shown.map((r) => r.id)).not.toContain('rainbow');              // the hub's recipe: its world not open yet
    for (const d of tiles()) expect(d.classList.contains(d.dataset.recipe === 'jump' ? 'got' : 'sil')).toBe(true);
    expect($('collectSay').textContent).toBe(`Зварено зілля: 1 з ${shown.length}`);
    expect(q('#recipes [data-recipe=jump]').title).toBe('Зілля стрибучості');
    q('#collectPages [data-page=sets]').click();
    expect($('recipes').classList.contains('hidden')).toBe(true);
    expect($('collect').classList.contains('hidden')).toBe(false);
  });

  it('an old save, nothing brewed: every recipe a silhouette; the hub open - the rainbow too', () => {
    const s = inWorlds('fairy', 'hub');
    open(s); q('#collectPages [data-page=recipes]').click();
    expect(tiles().map((d) => d.dataset.recipe)).toContain('rainbow');
    expect(tiles().every((d) => d.classList.contains('sil'))).toBe(true);
    expect($('collectSay').textContent).toBe(`Зварено зілля: 0 з ${tiles().length}`);
  });
});
