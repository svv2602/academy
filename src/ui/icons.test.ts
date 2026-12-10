// @vitest-environment happy-dom
// The menus' signs by name (./icons.ts): with no drawn sign in the build every place shows its emoji exactly as before and
// nothing watches the page; with one, a sign coming into the page takes its picture, keeps its emoji in data-icon and is
// read the same whether its picture came or not.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ICONS, signHtml, dressIcons, icon, iconArt, iconHtml, iconOf, setArtSource, unwatchIcons, watchIcons } from './icons';

const image = () => { const i = document.createElement('img'); i.src = 'data:,x'; return i; };
const tick = () => new Promise((r) => setTimeout(r, 0));

afterEach(() => { unwatchIcons(); setArtSource({ known: () => false, load: async () => null }); document.body.innerHTML = ''; });

describe('the menus\' signs', () => {
  it('a sign is its emoji, marked by its name and its emoji; markup and element alike', () => {
    const box = document.createElement('div');
    box.innerHTML = iconHtml('star', 'big');
    const s = box.firstElementChild as HTMLElement;
    expect(s.textContent).toBe(ICONS.star);
    expect(s.dataset.ico).toBe('star');
    expect(s.dataset.icon).toBe(ICONS.star);
    expect(s.className).toBe('ico big');
    expect(icon('star', 'big').outerHTML).toBe(s.outerHTML);
    expect(iconArt('star')).toBe('ui-star');
  });

  it('every sign has an emoji of its own and a name the bank can carry', () => {
    for (const [name, e] of Object.entries(ICONS)) {
      expect(name).toMatch(/^[a-z][a-z0-9_]*$/);
      expect(e.length).toBeGreaterThan(0);
      expect(e).not.toMatch(/[A-Za-z0-9<>"]/);
    }
  });

  it('no drawn sign in the build: nothing is watched, nothing asked, the emoji stays', async () => {
    const load = vi.fn(async () => image());
    setArtSource({ known: () => false, load });
    watchIcons(document.body, () => false);
    document.body.innerHTML = `<p>${iconHtml('book')}</p>`;
    dressIcons(document.body);
    await tick();
    expect(load).not.toHaveBeenCalled();
    expect(document.querySelector('.ico')!.textContent).toBe(ICONS.book);
    expect(document.querySelector('.ico.drawn')).toBeNull();
  });

  it('a drawn sign takes the emoji\'s place as the sign enters the page; its emoji is still what it reads', async () => {
    const load = vi.fn(async () => image());
    setArtSource({ known: (n) => n === 'ui-star' || n === 'ui-tab-dress', load });
    watchIcons(document.body, () => true);
    const p = document.createElement('p');
    p.innerHTML = `${iconHtml('star')} 12 ${iconHtml('book')} ${signHtml('tab-dress', '👗')}`;
    document.body.appendChild(p);
    await tick(); await tick();
    const [star, book, tab] = [...p.querySelectorAll<HTMLElement>('.ico')];
    expect(tab.classList.contains('drawn')).toBe(true);   // a sign of a place's own table, by its name
    expect(iconOf(tab)).toBe('👗');
    expect(star.classList.contains('drawn')).toBe(true);
    expect(star.querySelector('img.ico-art')).not.toBeNull();
    expect(star.textContent).toBe('');
    expect(iconOf(star)).toBe(ICONS.star);
    expect(book.textContent).toBe(ICONS.book);   // no picture of its own: its emoji
    expect(iconOf(book)).toBe(ICONS.book);
    // a page drawn again: dressed from the loaded picture, the bank asked once a picture (the star's, the tab's)
    p.innerHTML = iconHtml('star');
    await tick(); await tick();
    expect(p.querySelector('.ico.drawn img')).not.toBeNull();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('a picture the bank cannot give (no network, nothing cached): the emoji stays', async () => {
    setArtSource({ known: () => true, load: async () => { throw new Error('offline'); } });
    document.body.innerHTML = iconHtml('crystal');
    dressIcons(document.body);
    await tick(); await tick();
    expect(document.querySelector('.ico')!.textContent).toBe(ICONS.crystal);
    expect(document.querySelector('.ico.drawn')).toBeNull();
  });

  it('what reads a place without a sign reads its text', () => {
    const b = document.createElement('b'); b.textContent = '🌸';
    expect(iconOf(b)).toBe('🌸');
  });
});
