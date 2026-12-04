// @vitest-environment happy-dom
/**
 * «Рецепти» (the cauldron made more seen, the customer's word of 2026-11-28; src/ui/book.ts): the second page of the
 * tab of the collections - the recipes of the open worlds only, brewed once in colour, not yet the potion a silhouette,
 * and the line under it counts the brewed. On the page's own markup (index.html).
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import { WORLD_POTIONS, shownRecipes } from '../game/cauldron';
import { askBy, markHint } from '../game/potion-ask';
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
    expect([...document.querySelectorAll<HTMLElement>('#collectPages button')].map((b) => b.dataset.page)).toEqual(['sets', 'recipes', 'strong']);   // the strong recipes on a page of their own (PLAY-41)
    expect($('recipes').classList.contains('hidden')).toBe(true);      // the collections first
    q('#collectPages [data-page=recipes]').click();
    expect(book.collectState.page()).toBe('recipes');
    expect($('collect').classList.contains('hidden')).toBe(true);
    expect($('recipes').classList.contains('hidden')).toBe(false);
    const shown = shownRecipes(s).filter((r) => !r.makes);
    expect(tiles().map((d) => d.dataset.recipe)).toEqual(shown.map((r) => r.id));
    expect(shown.map((r) => r.id)).not.toContain('rainbow');              // the hub's recipe: its world not open yet
    for (const d of tiles()) expect(d.classList.contains(d.dataset.recipe === 'jump' ? 'got' : 'sil')).toBe(true);
    expect($('collectSay').textContent).toBe(`Зварено зілля: 1 з ${shown.length}`);
    expect(q('#recipes [data-recipe=jump]').title).toBe('Зілля стрибучості');
    // the strong ones: their own page, «×3» by the potion, counted apart
    q('#collectPages [data-page=strong]').click();
    expect(book.collectState.page()).toBe('strong');
    const strong = shownRecipes(s).filter((r) => r.makes);
    expect(tiles().map((d) => d.dataset.recipe)).toEqual(strong.map((r) => r.id));
    expect(strong.map((r) => r.id)).toEqual(['rainbow3']);
    expect(q('#recipes [data-recipe=rainbow3] .x3').textContent).toBe('×3');
    expect($('collectSay').textContent).toBe(`Зварено зілля: 0 з ${strong.length}`);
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
    expect(tiles().some((d) => d.dataset.recipe?.endsWith('3'))).toBe(false);    // the strong ones are on their own page
  });
});

describe('the satchel\'s page by the collections (PLAY-61)', () => {
  const pages = () => [...document.querySelectorAll<HTMLElement>('#collectPages button')].map((b) => b.dataset.page);
  it('none before she has it; then a fourth page 🎒 and the four two by two; not worn - ✕ chosen, the line asks to pick', () => {
    const s = inWorlds('fairy');
    open(s);
    expect([pages(), $('collectPages').classList.contains('pairs')]).toEqual([['sets', 'recipes', 'strong'], false]);
    book.bookView(false, s);
    s.owned = ['satchel'];
    open(s);
    expect([pages(), $('collectPages').classList.contains('pairs')]).toEqual([['sets', 'recipes', 'strong', 'satchel'], true]);
    q('#collectPages [data-page=satchel]').click();
    expect([$('satchel').classList.contains('hidden'), $('collect').classList.contains('hidden')]).toEqual([false, true]);
    expect(q('#satchel [data-kind=none]').classList.contains('sel')).toBe(true);
    expect($('collectSay').textContent).toBe('Обери знахідку для рюкзака');
  });
});

describe('the promises and the ask of a potion (part C2 of the cauldron)', () => {
  afterEach(() => { WORLD_POTIONS.on = true; });

  it('a resident that hinted at a potion of a world not open: its picture over the potion\'s silhouette, after the recipes', () => {
    WORLD_POTIONS.on = true;
    const s = inWorlds('fairy', 'hub', 'forest');
    markHint(s.worlds.forest, askBy('mudrena')!);
    open(s); q('#collectPages [data-page=recipes]').click();
    const promise = q('#recipes [data-promise=mudrena]');
    expect(promise.classList.contains('sil')).toBe(true);
    expect(promise.textContent).toContain('🦉');
    expect(tiles().at(-1)).toBe(promise);
    expect(tiles().map((d) => d.dataset.recipe)).toContain('firefly');      // the forest's own potion: a recipe
  });

  it('the card of the ask: the potion that goes, the stars that come; «Віддати» off with none in the stock', async () => {
    const { openPotionAsk } = await import('./trade');
    const s = inWorlds('fairy'); s.supplies = {};
    const none = openPotionAsk(s, '🦉', 'bubbles');
    expect(q('#tradeGo').hasAttribute('disabled')).toBe(true);
    expect(q('#trade .tr-gives').textContent).toBe('+15 ⭐');
    q('#tradeLater').click();
    expect(await none).toBe(false);
    s.supplies = { bubbles: 2 };
    const some = openPotionAsk(s, '🦉', 'bubbles');
    expect(q('#tradeGo').hasAttribute('disabled')).toBe(false);
    expect(q('#trade [data-potion=bubbles]').textContent).toContain('🫧');
    q('#tradeGo').click();
    expect(await some).toBe(true);
  });
});
