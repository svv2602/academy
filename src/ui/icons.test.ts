// @vitest-environment happy-dom
// The menus' signs by name (./icons.ts): with no drawn sign every place shows its emoji exactly as before and nothing
// watches the page; with one, a sign coming into the page takes its picture, keeps its emoji in data-icon and is read the
// same whether its picture came or not. The drawn signs of the build are small files of the core, each named.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ICONS, SIGN_FILE, dressIcons, icon, iconHtml, iconOf, setSignSource, signFile, signHtml, signText, textOf, unwatchIcons, watchIcons } from './icons';

const image = () => { const i = document.createElement('img'); i.src = 'data:,x'; return i; };
const tick = () => new Promise((r) => setTimeout(r, 0));
const DIR = join(process.cwd(), 'src/ui/signs');
const BUILT = readdirSync(DIR).filter((f) => f.endsWith('.webp'));

afterEach(() => { unwatchIcons(); setSignSource({ files: {}, load: async () => null }); document.body.innerHTML = ''; });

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
  });

  it('every sign has an emoji of its own and a name the markup can carry', () => {
    for (const [name, e] of Object.entries(ICONS)) {
      expect(name).toMatch(/^[a-z][a-z0-9-]*$/);
      expect(e.length).toBeGreaterThan(0);
      expect(e).not.toMatch(/[A-Za-z0-9<>"]/);
    }
  });

  it('the drawn signs of the build: small, every one named, every name of a picture there (the lead: ≤ 4 KB each, ≤ 0.15 MB)', () => {
    const files = BUILT.map((f) => f.replace(/\.webp$/, ''));
    let total = 0;
    for (const f of BUILT) { const n = statSync(join(DIR, f)).size; total += n; expect(n, f).toBeLessThanOrEqual(4096); }
    expect(total).toBeLessThanOrEqual(150_000);
    for (const [sign, f] of Object.entries(SIGN_FILE)) expect(files, `${sign} -> ${f}`).toContain(f);
    for (const name of Object.keys(ICONS)) expect(files.includes(SIGN_FILE[name] ?? name), name).toBe(true);
  });

  it('no drawn sign: nothing is watched, nothing asked, the emoji stays', async () => {
    const load = vi.fn(async () => image());
    setSignSource({ files: {}, load });
    await watchIcons(document.body);
    document.body.innerHTML = `<p>${iconHtml('book')}</p>`;
    dressIcons(document.body);
    await tick();
    expect(load).not.toHaveBeenCalled();
    expect(document.querySelector('.ico')!.textContent).toBe(ICONS.book);
    expect(document.querySelector('.ico.drawn')).toBeNull();
  });

  it('loaded at the start, a drawn sign takes the emoji\'s place as it enters the page; its emoji is still what it reads', async () => {
    const load = vi.fn(async () => image());
    setSignSource({ files: { star: 'star.webp', 'shop-dress': 'dress.webp' }, load });
    await watchIcons(document.body);
    expect(load).toHaveBeenCalledTimes(2);
    const p = document.createElement('p');
    p.innerHTML = `${iconHtml('star')} 12 ${iconHtml('book')} ${signHtml('tab-dress', '👗')}`;
    document.body.appendChild(p);
    await Promise.resolve();   // the watcher's turn: before the page is drawn
    const [star, book, tab] = [...p.querySelectorAll<HTMLElement>('.ico')];
    expect(star.classList.contains('drawn')).toBe(true);
    expect(star.querySelector('img.ico-art')).not.toBeNull();
    expect(star.textContent).toBe('');
    expect(iconOf(star)).toBe(ICONS.star);
    expect(tab.classList.contains('drawn')).toBe(true);   // a sign of a place's own table, by its file (SIGN_FILE)
    expect(iconOf(tab)).toBe('👗');
    expect(book.textContent).toBe(ICONS.book);   // no picture of its own: its emoji
    expect(textOf(p)).toBe(`${ICONS.star} 12 ${ICONS.book} 👗`);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('the task panel\'s buttons of a sign alone (🔊, ✓) become the sign as they enter; a button with words stays as it is', async () => {
    setSignSource({ files: { 'sound-on': 's.webp', check: 'c.webp' }, load: async () => image() });
    await watchIcons(document.body);
    const box = document.createElement('div');
    box.innerHTML = '<button class="en-again">🔊</button><button class="np-key np-ok" data-key="✓">✓</button><button class="talk-hear">🔊 hear</button>';
    document.body.appendChild(box);
    await Promise.resolve();
    const [again, ok, hear] = [...box.querySelectorAll('button')];
    expect(again.querySelector('.ico.drawn img')).not.toBeNull();
    expect(textOf(again)).toBe('🔊');
    expect(ok.querySelector('.ico.drawn')).not.toBeNull();
    expect(ok.dataset.key).toBe('✓');
    expect(hear.textContent).toBe('🔊 hear');
  });

  it('a picture that fails: the emoji stays', async () => {
    setSignSource({ files: { crystal: 'c.webp' }, load: async () => { throw new Error('broken'); } });
    await watchIcons(document.body);
    document.body.innerHTML = iconHtml('crystal');
    await tick();
    expect(document.querySelector('.ico')!.textContent).toBe(ICONS.crystal);
    expect(document.querySelector('.ico.drawn')).toBeNull();
    expect(signFile('crystal')).toBe('crystal');
    expect(signFile('nothing')).toBeNull();
  });

  it('a line of text carries its stars as signs and reads back as it was; what has no sign reads its text', () => {
    const b = document.createElement('b');
    b.innerHTML = signText('Купити за 5 ⭐ <b>');
    expect(b.querySelector('.ico')!.getAttribute('data-ico')).toBe('star');
    expect(textOf(b)).toBe('Купити за 5 ⭐ <b>');
    const plain = document.createElement('b'); plain.textContent = '🌸';
    expect(iconOf(plain)).toBe('🌸');
  });
});
