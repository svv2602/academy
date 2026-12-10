// @vitest-environment happy-dom
// The book's pictures (./book-art.ts): a tile keeps its emoji until its picture is there, takes it at once when it was
// loaded before, never asks the bank for a file the build has not; the large view (./drawing-view.ts) shows a picture
// in its own aspect and leafs through the postcards without closing.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { achArt, artNow, artOf, artThere, cardArt, putArt, setArtSource } from './book-art';
import { drawingView, showArt, swapArt } from './drawing-view';
import { CHANGES, artOfLook } from '../game/changes';
import { ACHIEVEMENTS } from '../game/achievements';

const image = (w = 192, h = 192) => { const i = document.createElement('img'); Object.defineProperty(i, 'naturalWidth', { value: w }); Object.defineProperty(i, 'naturalHeight', { value: h }); i.src = 'data:,x'; return i; };
const tile = () => { const b = document.createElement('button'); b.innerHTML = '<span class="ic">🌸</span><span class="wb">💎</span>'; document.body.appendChild(b); return b; };

afterEach(() => { setArtSource({ known: () => false, load: async () => null }); document.body.innerHTML = ''; });

describe('the book\'s pictures', () => {
  it('names every row of «Що змінилось», every achievement and every postcard; the letter\'s tile has the pictures of her card', () => {
    const names = CHANGES.flatMap((r) => Object.values(r.looks).map(artOfLook));
    expect(names.every((n) => /^(book-chg-[a-z_]+|sky-post-(sun|flower|heart))$/.test(n))).toBe(true);
    expect(artOfLook({ icon: '🌸', caption: 'chg_flowerbed' })).toBe('book-chg-flowerbed');
    expect(Object.values(CHANGES.find((r) => r.key === 'postcard')!.looks).map(artOfLook)).toEqual(['sky-post-sun', 'sky-post-flower', 'sky-post-heart']);
    expect(ACHIEVEMENTS.map((a) => achArt(a.id))).toContain('book-ach-tree_bloom');
    expect(cardArt('glade')).toBe('book-card-glade');
  });

  it('with no bank (or a file the build has not): the emoji stays and nothing is asked', async () => {
    const load = vi.fn(async () => image());
    setArtSource({ known: (n) => n === 'book-chg-there', load });
    const b = tile();
    putArt(b.querySelector('.ic'), 'book-chg-missing');
    expect(await artOf('book-chg-missing')).toBeNull();
    expect(load).not.toHaveBeenCalled();
    expect(b.querySelector('.ic')!.textContent).toBe('🌸');
    expect(artThere('book-chg-missing')).toBe(false);
  });

  it('a picture of the build replaces the emoji when it comes, its badges kept; loaded once, then at once', async () => {
    const load = vi.fn(async () => image());
    setArtSource({ known: () => true, load });
    const b = tile();
    putArt(b.querySelector('.ic'), 'book-chg-flowerbed');
    expect(b.querySelector('.ic')!.textContent).toBe('🌸');   // the emoji until it comes
    await artOf('book-chg-flowerbed');
    expect(b.querySelector('.ic img.art')).not.toBeNull();
    expect(b.classList.contains('has-art')).toBe(true);
    expect((b.querySelector('.ic') as HTMLElement).dataset.icon).toBe('🌸');   // its sign kept, for what reads the tile
    expect(b.querySelector('.wb')!.textContent).toBe('💎');
    const again = tile();
    putArt(again.querySelector('.ic'), 'book-chg-flowerbed');
    expect(again.querySelector('.ic img.art')).not.toBeNull();   // at once: no blink of the emoji on a page drawn again
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('a picture the bank cannot give (no network, nothing cached; or it fails): the emoji stays', async () => {
    setArtSource({ known: () => true, load: async () => { throw new Error('offline'); } });
    const b = tile();
    putArt(b.querySelector('.ic'), 'book-ach-first_task');
    expect(await artOf('book-ach-first_task')).toBeNull();
    expect(b.querySelector('.ic')!.textContent).toBe('🌸');
    expect(artNow('book-ach-first_task')).toBeNull();
  });

  it('large: in its own aspect; ← → swap the picture and do not close it; a tap begun on it closes it', async () => {
    setArtSource({ known: () => true, load: async () => image(1024, 576) });
    await artOf('book-card-fairy'); await artOf('book-card-forest');
    const next = document.createElement('button');
    next.addEventListener('click', () => swapArt(artNow('book-card-forest')!, 'book-card-forest'));
    showArt(artNow('book-card-fairy')!, 'book-card-fairy', () => {}, [next]);
    const view = document.getElementById('drawingView')!, frame = view.querySelector('.dv-frame') as HTMLElement;
    expect(frame.style.getPropertyValue('--ar')).toBe(String(1024 / 576));
    expect(drawingView).toMatchObject({ open: true, what: 'book-card-fairy' });
    next.dispatchEvent(new Event('pointerdown', { bubbles: true })); next.click();
    expect(drawingView).toMatchObject({ open: true, what: 'book-card-forest' });
    expect(frame.querySelectorAll('.dv-paper')).toHaveLength(1);
    view.dispatchEvent(new Event('pointerdown')); view.click();
    expect(drawingView).toMatchObject({ open: false, what: null });
  });
});
