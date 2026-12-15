// @vitest-environment happy-dom
/**
 * The board's card and the cauldron's word of it (LEARN-32, ./trainer.ts, ./cauldron.ts): what the card shows it may
 * earn, the card of the finds, the dots over the task, and the cat at the cauldron sending her to the board only for a
 * find the board offers while the day's sessions pay.
 */
import { describe, expect, it } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import { NAME_MIN_PX, boardDots, boardState, chooseFind, fitNames, openBoard } from './trainer';
import { boardHas } from './cauldron';
import { RECIPES } from '../game/cauldron';
import { TRAIN_PAID } from '../game/trainer';
import { dayKey } from '../game/playtime';

const fairy = (stash: Record<string, number> = {}): Save => { const s = defaultSave(); for (const w of ['fairy', 'forest']) (s.worlds as Record<string, unknown>)[w] ??= { found: [], flags: {} }; s.stash = { ...stash }; return s; };
const speed = RECIPES.find((r) => r.id === 'firefly')!;

describe('the card of the board', () => {
  it('shows what a session may earn while the day pays; the skill chosen carries it', () => {
    const s = fairy({ cone: 3 });
    let got: unknown = null;
    openBoard({ save: s, pause: () => {}, pick: (k, offer) => { got = { k, offer }; } });
    const shown = [...document.querySelectorAll('#board .bd-earn .bd-find')].map((e) => (e as HTMLElement).dataset.kind);
    expect(shown).toEqual(boardState.offer);
    expect(shown[0]).toBe('butterfly');
    (document.querySelector('#board .bd-skill') as HTMLElement).click();
    expect(got).toEqual({ k: expect.any(String), offer: shown });
  });

  it('the day\'s paid sessions done: no line of earnings', () => {
    const s = fairy();
    s.train = { days: 1, last: dayKey(new Date()), paid: TRAIN_PAID };
    openBoard({ save: s, pause: () => {}, pick: () => {} });
    expect(document.querySelector('#board .bd-earn')).toBeNull();
    (document.getElementById('boardClose') as HTMLElement).click();
  });

  it('the card of the finds: a kind touched is the one taken, the game goes on', async () => {
    const paused: boolean[] = [];
    const p = chooseFind(['acorn', 'feather', 'mushroom'], (v) => paused.push(v));
    expect(boardState.choosing).toEqual(['acorn', 'feather', 'mushroom']);
    (document.querySelector('#board .bd-take[data-kind=feather]') as HTMLElement).click();
    expect(await p).toBe('feather');
    expect(paused).toEqual([true, false]);
    expect(boardState.choosing).toEqual([]);
  });

  it('the dots over the task card: done ones filled, taken away at the end', () => {
    document.body.innerHTML = '<div id="task"><div class="t-card"></div></div>';
    boardDots(2, 4);
    expect([...document.querySelectorAll('#task .t-card #boardDots i')].map((i) => i.className)).toEqual(['on', 'on', '', '']);
    boardDots(null);
    expect(document.getElementById('boardDots')).toBeNull();
  });
});

describe('the cat at the cauldron sends her to the board', () => {
  it('for a find the recipe lacks and the board offers', () => {
    expect(boardHas(fairy({ cone: 3 }), speed)).toEqual(['butterfly']);
  });
  it('not when the day\'s sessions pay no more', () => {
    const s = fairy({ cone: 3 });
    s.train = { days: 1, last: dayKey(new Date()), paid: TRAIN_PAID };
    expect(boardHas(s, speed)).toEqual([]);
  });
  it('not for a recipe she can brew', () => {
    expect(boardHas(fairy({ cone: 3, butterfly: 1 }), speed)).toEqual([]);
  });
});

describe('the names of the skills on the card (fitNames)', () => {
  it('a name breaks between its words only: its size steps down until its longest word fits its button; below the least size the word may break', () => {
    document.head.innerHTML = '<style>.nm { font-size: 18px; }</style>';
    document.body.innerHTML = '<div id="names"><span class="nm">Лічба</span><span class="nm">Закономірності</span><span class="nm">Числовий ряд</span><span class="nm">Найзакономірнішісінькості</span></div>';
    const list = document.getElementById('names')!;
    // the device's own measure, made up: 9 px a letter at 18 px, a box of 121 px (four in a row at 832 px)
    const size = (nm: HTMLElement) => parseFloat(getComputedStyle(nm).fontSize);
    const longest = (nm: HTMLElement) => Math.max(...nm.textContent!.split(' ').map((w) => w.length));
    const out = (nm: HTMLElement) => (longest(nm) * 9 * size(nm)) / 18 > 121;
    fitNames(list, out);
    const [count, pattern, series, long] = [...list.querySelectorAll<HTMLElement>('.nm')];
    expect(size(count)).toBe(18);
    expect(count.style.fontSize).toBe('');
    expect(size(pattern)).toBe(17);                       // 14 letters: 126 px at 18, 119 at 17
    expect(series.style.fontSize).toBe('');              // two words, each fits: it breaks between them, the size stays
    expect(size(long)).toBe(NAME_MIN_PX);                // too long even at the least size: there it may break
    expect(long.classList.contains('squeezed')).toBe(true);
    expect(pattern.classList.contains('squeezed')).toBe(false);
    // measured again (the game's font came later): the names start from their own size, nothing is left of before
    fitNames(list, () => false);
    expect([...list.querySelectorAll<HTMLElement>('.nm')].map((nm) => [nm.style.fontSize, nm.classList.contains('squeezed')])).toEqual([['', false], ['', false], ['', false], ['', false]]);
  });
});
