// @vitest-environment happy-dom
/**
 * The flask of the potions (./supplies.ts; the customer 2026-12-23): one button with the whole stock, its kinds behind a
 * tap - a tap drinks nothing until a kind is chosen, a touch elsewhere closes them, the rings turn without new buttons.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Supplies, SupplyButton } from '../game/supplyfx';
import { initSupplyRow } from './supplies';

afterEach(() => { document.body.innerHTML = ''; document.body.className = ''; });

const make = (buttons: SupplyButton[]) => {
  const drunk: string[] = [];
  const supplies = { buttons: () => buttons, drink: (id: string) => { drunk.push(id); }, onDrink: () => {} } as unknown as Supplies;
  const draw = initSupplyRow(supplies, { say: vi.fn() });
  const $ = (sel: string) => document.querySelector<HTMLElement>(`#supplies ${sel}`);
  return { draw, drunk, $, row: () => document.getElementById('supplies')!, open: () => !$('.kinds')!.classList.contains('hidden') };
};
const potion = (id: string, count: number, left = 0) => ({ id, count, left, refusal: null }) as unknown as SupplyButton;

describe('the flask of the potions', () => {
  it('is one button with the whole stock, its kinds hidden; none without potions', () => {
    const none = make([]); none.draw(true);
    expect(none.row().classList.contains('hidden')).toBe(true);
    document.body.innerHTML = '';
    const p = make([potion('bubbles', 2), potion('cloud', 1)]); p.draw(true);
    expect([p.row().classList.contains('hidden'), p.$('.flask b')!.textContent, p.open()]).toEqual([false, '3', false]);
  });
  it('drinks only by the second tap, on a kind, and closes', () => {
    const p = make([potion('bubbles', 2), potion('cloud', 1)]); p.draw(true);
    p.$('.flask')!.click();
    expect([p.drunk, p.open(), document.body.classList.contains('potions-open')]).toEqual([[], true, true]);
    p.$('[data-id="cloud"]')!.click();
    expect([p.drunk, p.open(), document.body.classList.contains('potions-open')]).toEqual([['cloud'], false, false]);
  });
  it('closes by a touch elsewhere, by the flask again, and when she cannot walk', () => {
    const p = make([potion('bubbles', 1)]); p.draw(true);
    p.$('.flask')!.click(); document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(p.open()).toBe(false);
    p.$('.flask')!.click(); p.$('.flask')!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(p.open()).toBe(true);
    p.$('.flask')!.click();
    expect(p.open()).toBe(false);
    p.$('.flask')!.click(); p.draw(false);
    expect([p.row().classList.contains('hidden'), document.body.classList.contains('potions-open')]).toEqual([true, false]);
    p.draw(true);
    expect(p.open()).toBe(false);
  });
  it('turns the rings of the same buttons as the time goes, the flask by the longest', () => {
    const list = [potion('bubbles', 1, 30), potion('cloud', 1, 60)];
    const p = make(list); p.draw(true);
    const flask = p.$('.flask')!, kind = p.$('[data-id="bubbles"]')!;
    expect([flask.classList.contains('on'), kind.style.getPropertyValue('--left'), flask.style.getPropertyValue('--left')]).toEqual([true, '0.5', '1']);
    list[0] = potion('bubbles', 1, 15); list[1] = potion('cloud', 1, 45); p.draw(true);
    expect([p.$('.flask') === flask, p.$('[data-id="bubbles"]') === kind, kind.style.getPropertyValue('--left'), flask.style.getPropertyValue('--left')]).toEqual([true, true, '0.25', '0.75']);
  });
});
