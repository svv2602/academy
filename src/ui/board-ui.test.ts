// @vitest-environment happy-dom
/**
 * The board's card and the cauldron's word of it (LEARN-32, ./trainer.ts, ./cauldron.ts): what the card shows it may
 * earn, the card of the finds, the dots over the task, and the cat at the cauldron sending her to the board only for a
 * find the board offers while the day's sessions pay.
 */
import { describe, expect, it } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import { boardDots, boardState, chooseFind, openBoard } from './trainer';
import { boardHas } from './cauldron';
import { RECIPES } from '../game/cauldron';
import { TRAIN_PAID } from '../game/trainer';
import { dayKey } from '../game/playtime';

const fairy = (stash: Record<string, number> = {}): Save => { const s = defaultSave(); (s.worlds as Record<string, unknown>).fairy ??= { found: [], flags: {} }; s.stash = { ...stash }; return s; };
const speed = RECIPES.find((r) => r.id === 'speed')!;

describe('the card of the board', () => {
  it('shows what a session may earn while the day pays; the skill chosen carries it', () => {
    const s = fairy({ mushroom: 2 });
    let got: unknown = null;
    openBoard({ save: s, pause: () => {}, pick: (k, offer) => { got = { k, offer }; } });
    const shown = [...document.querySelectorAll('#board .bd-earn .bd-find')].map((e) => (e as HTMLElement).dataset.kind);
    expect(shown).toEqual(boardState.offer);
    expect(shown[0]).toBe('feather');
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
    expect(boardHas(fairy({ mushroom: 2 }), speed)).toEqual(['feather']);
  });
  it('not when the day\'s sessions pay no more', () => {
    const s = fairy({ mushroom: 2 });
    s.train = { days: 1, last: dayKey(new Date()), paid: TRAIN_PAID };
    expect(boardHas(s, speed)).toEqual([]);
  });
  it('not for a recipe she can brew', () => {
    expect(boardHas(fairy({ mushroom: 2, feather: 1 }), speed)).toEqual([]);
  });
});
