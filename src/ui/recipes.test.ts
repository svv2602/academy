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
    const s = inWorlds('fairy', 'forest', 'sea'); s.brewed = ['firefly'];
    open(s);
    expect([...document.querySelectorAll<HTMLElement>('#collectPages button')].map((b) => b.dataset.page)).toEqual(['sets', 'recipes']);
    expect($('recipes').classList.contains('hidden')).toBe(true);      // the collections first
    q('#collectPages [data-page=recipes]').click();
    expect(book.collectState.page()).toBe('recipes');
    expect($('collect').classList.contains('hidden')).toBe(true);
    expect($('recipes').classList.contains('hidden')).toBe(false);
    const shown = shownRecipes(s);
    expect(shown.map((r) => r.id)).toEqual(['firefly', 'bubbles']);        // the Sweet Land and the sky not open yet
    expect(tiles().map((d) => d.dataset.recipe)).toEqual(shown.map((r) => r.id));
    for (const d of tiles()) expect(d.classList.contains(d.dataset.recipe === 'firefly' ? 'got' : 'sil')).toBe(true);
    expect($('collectSay').textContent).toBe(`Зварено зілля: 1 з ${shown.length}`);
    expect(q('#recipes [data-recipe=firefly]').title).toBe(strings.t('supn_firefly' as never));
    q('#collectPages [data-page=sets]').click();
    expect($('recipes').classList.contains('hidden')).toBe(true);
    expect($('collect').classList.contains('hidden')).toBe(false);
  });

  it('nothing brewed: every recipe a silhouette; no page of the strong ones any more', () => {
    const s = inWorlds('fairy', 'hub', 'forest');
    open(s); q('#collectPages [data-page=recipes]').click();
    expect(tiles().map((d) => d.dataset.recipe)).toEqual(['firefly']);
    expect(tiles().every((d) => d.classList.contains('sil'))).toBe(true);
    expect($('collectSay').textContent).toBe(`Зварено зілля: 0 з ${tiles().length}`);
  });
});

describe('the pages of the collections after the satchel went (2026-12-15)', () => {
  it('a save that still owns the satchel gets the two pages; the old page is not offered', () => {
    const s = inWorlds('fairy', 'forest');
    s.owned = ['satchel'];
    s.satchelFind = 'acorn';
    s.gear = { ...s.gear, side: 'satchel' } as typeof s.gear;
    open(s);
    expect([...document.querySelectorAll<HTMLElement>('#collectPages button')].map((b) => b.dataset.page)).toEqual(['sets', 'recipes']);
    expect(document.getElementById('satchel')).toBeNull();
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
