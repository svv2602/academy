// @vitest-environment happy-dom
// «Табель» (./book-school.ts): the cards got in colour with their pictures asked of the bank, the ones not got dark emoji
// with no picture fetched - a darkened picture on its white ground is a grey square, not a silhouette.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { forgetSchoolPick, renderSchool } from './book-school';
import { setArtSource } from './book-art';
import { SCHOOL_CARDS } from '../game/school';

const image = () => { const i = document.createElement('img'); i.src = 'data:,x'; return i; };

afterEach(() => { setArtSource({ known: () => false, load: async () => null }); forgetSchoolPick(); document.body.innerHTML = ''; });

describe('the report card\'s cards', () => {
  it('asks the bank for the pictures of the cards got only; the others stay dark emoji', async () => {
    const load = vi.fn(async (_name: string) => image());
    setArtSource({ known: () => true, load });
    const box = document.createElement('div'), line = document.createElement('p');
    document.body.append(box, line);
    const sea = SCHOOL_CARDS.sea, got = [sea[0].id, sea[3].id];
    renderSchool(box, line, { school: { sea: { days: ['2026-12-14'], lessons: 5, cards: got } } } as never, () => '🦪', [], () => {});
    const tiles = [...box.querySelectorAll<HTMLButtonElement>('.sc-card')];
    expect(tiles.map((b) => b.dataset.state)).toEqual(sea.map((c) => (got.includes(c.id) ? 'got' : 'sil')));
    await Promise.resolve(); await Promise.resolve();
    expect(load.mock.calls.map(([n]) => n).sort()).toEqual([sea[0].picture, sea[3].picture].sort());
    const dark = tiles[1];
    expect(dark.querySelector('.ic img')).toBeNull();
    expect(dark.querySelector('.ic')!.textContent).toBe(sea[1].emoji);
  });
});
