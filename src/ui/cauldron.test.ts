// @vitest-environment happy-dom
/**
 * The card of the cauldron and a potion she wants (PLAY-48, src/game/potion-wish.ts): it opens with the wished recipe
 * chosen and its button breathing - the one nearest step; its finds missing, the cat says where to get them in place of
 * the greeting. The recipe of the day it shows is the recipe of that day from then on.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import { wishPlace } from '../game/potion-wish';
import type { RecipeDaySave } from '../game/recipe-day';
import { dayKey } from '../game/playtime';
import { addToStash } from '../game/stash';
import { openCauldron, cauldronState } from './cauldron';
import { addStrings } from './strings';
import { strings as taskStrings } from '../s2/strings-tasks';

addStrings(taskStrings, true);     // the label of «Рецепт дня», as src/main.ts adds it

const part = () => ({ quests: {}, final: false, starsTaken: [], flags: {} as Record<string, boolean>, pos: null });
function saveWith(stash: Record<string, number>): Save {
  const s = defaultSave();
  s.worlds = { fairy: part(), hub: part(), forest: part() } as never;
  for (const [k, n] of Object.entries(stash)) addToStash(s, k, n);
  return s;
}
function open(s: Save, recipe = false) {
  const said: string[] = [];
  openCauldron({ save: s, persist: vi.fn(), pause: () => {}, say: (k) => { said.push(k); }, ...(recipe ? { recipe: () => {} } : {}) });
  const button = (id: string) => document.querySelector<HTMLElement>(`#cauldron .cd-recipe[data-recipe="${id}"]`);
  return { said, button };
}

afterEach(() => { document.getElementById('cauldronClose')?.dispatchEvent(new Event('click')); document.body.innerHTML = ''; });

describe('the card of the cauldron and a potion she wants', () => {
  it('no wish: nothing chosen, the greeting', () => {
    const { said, button } = open(saveWith({ acorn: 2, feather: 1 }));
    expect([said, cauldronState.brew, button('firefly')!.className]).toEqual([['cauldron_hi'], null, 'cd-recipe']);
  });

  it('wished and brewable: its recipe chosen and breathing, the greeting', () => {
    const s = saveWith({ berry: 2, butterfly: 1, stardust: 1 });
    wishPlace(s.worlds.forest, 'forest');
    const { said, button } = open(s);
    expect(cauldronState.brew?.recipe.id).toBe('firefly');
    expect(button('firefly')!.classList.contains('sel') && button('firefly')!.classList.contains('wish')).toBe(true);
    expect(said).toEqual(['cauldron_hi']);
  });

  it('wished, its finds missing: chosen, and the cat says where to get them in place of the greeting - the board\'s finds in the pot', () => {
    const s = saveWith({ berry: 1, butterfly: 1 });
    wishPlace(s.worlds.forest, 'forest');
    const { said } = open(s);
    expect(cauldronState.brew?.recipe.id).toBe('firefly');
    expect(said).toHaveLength(1);
    expect(['cauldron_board', 'cauldron_more']).toContain(said[0]);
    const pot = document.querySelector<HTMLElement>('#cauldron .cd-pot')!;
    // the step on the card itself: «📋» and the finds the board pays, in the pot (no row more); none when the board pays none
    expect(pot.classList.contains('board')).toBe(said[0] === 'cauldron_board');
    if (said[0] === 'cauldron_board') expect(pot.textContent!.startsWith('📋')).toBe(true);
  });

  it('the cat\'s bubble out of sight while the card is open, back as it closes', () => {
    const bubble = document.createElement('div');
    bubble.id = 'bubble';
    document.body.appendChild(bubble);
    open(saveWith({ acorn: 2, feather: 1 }));
    expect(bubble.style.display).toBe('none');
    document.getElementById('cauldronClose')!.dispatchEvent(new Event('click'));
    expect(bubble.style.display).toBe('');
  });

  it('the recipe of the day shown is the recipe of that day', () => {
    const s = saveWith({ acorn: 2, feather: 1 });
    open(s, true);
    expect((s as RecipeDaySave).recipeShown).toEqual({ day: dayKey(new Date()), id: cauldronState.day });
  });
});
