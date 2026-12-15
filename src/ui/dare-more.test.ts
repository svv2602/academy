// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { askMore } from './dare';
import { chooseTalk } from './trade';

const ids = () => [...document.querySelectorAll('#trade button')].map((b) => b.id);

describe('«Далі» first after two games in a row', () => {
  it('the card of «А ще одну?» has «Далі» first, then «Так!» and «Іншим разом»; «Далі» resolves next', async () => {
    const got = askMore('🦄');
    expect(ids()).toEqual(['more_next', 'more_yes', 'more_no']);
    (document.getElementById('more_next') as HTMLElement).click();
    expect(await got).toBe('next');
    const yes = askMore('🦄');
    (document.getElementById('more_yes') as HTMLElement).click();
    expect(await yes).toBe('yes');
  });

  it('the choice of a talk has «Далі» first only when asked to', async () => {
    const plain = chooseTalk('🦄');
    expect(ids()).toEqual(['talk_play', 'talk_trade', 'talk_bye']);
    (document.getElementById('talk_bye') as HTMLElement).click();
    expect(await plain).toBe('bye');
    const next = chooseTalk('🦄', true);
    expect(ids()).toEqual(['talk_next', 'talk_play', 'talk_trade', 'talk_bye']);
    (document.getElementById('talk_next') as HTMLElement).click();
    expect(await next).toBe('next');
  });
});
