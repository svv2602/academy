// @vitest-environment happy-dom
// «Звірі заповідника» (./book-reserve.ts): the land of the card given last shown first, the cards got in colour with their
// pictures asked of the bank, the ones not got dark emoji with no picture fetched; a tap on a card got - large, its line.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { forgetReservePick, renderReserve, reservePage } from './book-reserve';
import { setArtSource } from './book-art';
import { RESERVE_CARDS, reserveArt } from '../game/reserve-cards';

const image = () => { const i = document.createElement('img'); i.src = 'data:,x'; return i; };
const save = (cards: string[]) => ({ worlds: { reserve: { quests: {}, final: false, starsTaken: [], flags: {}, pos: null, cards } } }) as never;

afterEach(() => { setArtSource({ known: () => false, load: async () => null }); forgetReservePick(); document.body.innerHTML = ''; });

describe('the page of the reserve\'s cards', () => {
  it('shows the land of the card given last; asks the bank for the pictures of the cards got only', async () => {
    const load = vi.fn(async (_name: string) => image());
    setArtSource({ known: () => true, load });
    const box = document.createElement('div'), line = document.createElement('p');
    document.body.append(box, line);
    const desert = RESERVE_CARDS.desert.map((c) => c.id);
    renderReserve(box, line, save(['bear', desert[0], desert[2]]), () => false, () => {});
    expect(box.querySelector<HTMLElement>('.rc-cards')!.dataset.land).toBe('desert');
    const tiles = [...box.querySelectorAll<HTMLButtonElement>('.rc-card')];
    expect(tiles.map((b) => b.dataset.state)).toEqual(desert.map((id, i) => (i === 0 || i === 2 ? 'got' : 'sil')));
    expect(tiles.filter((b) => b.disabled).length).toBe(4);
    await Promise.resolve(); await Promise.resolve();
    expect(load.mock.calls.map(([n]) => n).sort()).toEqual([reserveArt(desert[0]), reserveArt(desert[2])].sort());
    // the dark ones keep their emoji
    expect(tiles[1].querySelector('.ic img')).toBeNull();
    expect(tiles[1].querySelector('.ic')!.textContent).toBe(RESERVE_CARDS.desert[1].emoji);
  });

  it('a tap on a card got: large by its picture, its name and fact in the line', () => {
    setArtSource({ known: () => false, load: async () => null });
    const box = document.createElement('div'), line = document.createElement('p'), large = vi.fn();
    document.body.append(box, line);
    renderReserve(box, line, save(['hedgehog']), () => false, large);
    box.querySelector<HTMLButtonElement>('[data-card="hedgehog"]')!.click();
    expect(large).toHaveBeenCalledWith(reserveArt('hedgehog'));
    expect(reservePage.picked()).toBe('hedgehog');
    expect(line.textContent).toMatch(/^Їжак|\. /);
  });
});
