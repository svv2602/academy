// @vitest-environment happy-dom
// The card of a choice (./choice-card.ts): one at a time, the one held first; taken away with nothing picked.
import { afterEach, describe, expect, it } from 'vitest';
import { cardState, cardsBusy, cardsHeld, chooseOne, holdCards, withdrawCard } from './choice-card';

const CARD = { id: 'signChoice', who: '🍪', cls: 'sign-card', closeId: 'signClose' };
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('the card of a choice', () => {
  afterEach(() => { withdrawCard(CARD.id); holdCards(CARD.id, false); document.body.innerHTML = ''; });

  it('draws its choices and ✕, marks the one chosen before, and gives the index picked', async () => {
    const got = chooseOne(CARD, [{ id: 'sign_star', icon: '⭐', text: 'Зірочка', on: true, data: { kind: 'star' } }, { id: 'sign_heart', icon: '❤️', text: 'Сердечко' }]);
    expect(cardState.open).toBe(CARD.id);
    expect(cardsBusy()).toBe(true);
    const buttons = [...document.querySelectorAll<HTMLButtonElement>('#signChoice button')];
    expect(buttons.map((b) => b.id)).toEqual(['sign_star', 'sign_heart', 'signClose']);
    expect(buttons[0].classList.contains('on')).toBe(true);
    expect(buttons[0].dataset.kind).toBe('star');
    buttons[1].click();
    await expect(got).resolves.toBe(1);
    expect(cardState.open).toBeNull();
    expect(cardsBusy()).toBe(false);
  });

  it('✕ gives -1, taken away gives -2', async () => {
    const a = chooseOne(CARD, [{ id: 'sign_star', icon: '⭐', text: 'Зірочка' }]);
    (document.getElementById('signClose') as HTMLButtonElement).click();
    await expect(a).resolves.toBe(-1);
    const b = chooseOne(CARD, [{ id: 'sign_star', icon: '⭐', text: 'Зірочка' }]);
    withdrawCard(CARD.id); await flush();
    await expect(b).resolves.toBe(-2);
    expect(document.getElementById('signChoice')).toBeNull();
  });

  it('a card held is due here: the others wait (one at a time), the holder itself does not', () => {
    expect(cardsHeld()).toBe(false);
    holdCards(CARD.id, true);
    expect(cardsHeld()).toBe(true);
    expect(cardsHeld(CARD.id)).toBe(false);
    holdCards(CARD.id, false);
    expect(cardsHeld()).toBe(false);
  });
});
