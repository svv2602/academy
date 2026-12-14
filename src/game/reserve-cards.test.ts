// @vitest-environment happy-dom
import { existsSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { defaultSave, loadSave, storeSave, type WorldState } from '../core/save';
import { isSharedKey } from '../ui/strings';
import { CARD_LANDS, CARD_WORLD, RESERVE_CARDS, cardsOf, giveCard, reserveArt, reserveCardsOf, reserveCardsShown } from './reserve-cards';
import { SCHOOL_CARDS } from './school';
import { CAMERA_LANDS } from '../worlds/reserve/camera-rules';

const ws = (cards?: unknown): WorldState => ({ quests: {}, final: false, starsTaken: [], flags: {}, pos: null, ...(cards === undefined ? {} : { cards: cards as string[] }) });

describe('the cards of nature of the reserve', () => {
  afterEach(() => { localStorage.clear(); });

  it('six a land, in the trail camera\'s lands; 30 ids, each once; the coast\'s the school\'s', () => {
    expect([...CARD_LANDS]).toEqual([...CAMERA_LANDS]);
    for (const l of CARD_LANDS) expect(RESERVE_CARDS[l], l).toHaveLength(6);
    const ids = CARD_LANDS.flatMap((l) => RESERVE_CARDS[l].map((c) => c.id));
    expect(new Set(ids).size).toBe(30);
    expect(RESERVE_CARDS.shore).toBe(SCHOOL_CARDS.sea);
  });

  it('each with its name and fact, its emoji of one code point, its picture in the world\'s own files', () => {
    for (const l of CARD_LANDS) for (const c of RESERVE_CARDS[l]) {
      expect(isSharedKey(`card_${c.id}`), c.id).toBe(true);
      expect(isSharedKey(`card_${c.id}_fact`), c.id).toBe(true);
      if (l === 'shore') continue;
      expect(c.picture).toBe(reserveArt(c.id));
      expect([...c.emoji.replace('️', '')], c.id).toHaveLength(1);
      expect(existsSync(`worlds-data/reserve/story/reserve/card-${c.id}.webp`), c.id).toBe(true);
    }
  });

  it('a land laid out gives its next card not had, in order; none when all are had', () => {
    const w = ws();
    expect(giveCard(w, 'forest')?.id).toBe('bear');
    expect(giveCard(w, 'polar')?.id).toBe('lagopus');
    expect(giveCard(w, 'forest')?.id).toBe('boar');
    expect(w.cards).toEqual(['bear', 'lagopus', 'boar']);
    for (let i = 0; i < 4; i++) giveCard(w, 'forest');
    expect(giveCard(w, 'forest')).toBeNull();
    expect(w.cards).toHaveLength(7);
  });

  it('a damaged field read as what of it is sound; an unknown id kept but not shown', () => {
    expect(cardsOf(ws('no'))).toEqual([]);
    expect(cardsOf(ws(['bear', 3, null, '', 'bear', 'dodo']))).toEqual(['bear', 'dodo']);
    const s = defaultSave();
    s.worlds[CARD_WORLD] = ws(['bear', 'dodo']);
    expect(reserveCardsOf(s)).toEqual(['bear']);
    expect(reserveCardsShown(s)).toBe(true);
    expect(reserveCardsShown(defaultSave())).toBe(false);
    s.worlds[CARD_WORLD] = ws(['dodo']);
    expect(reserveCardsShown(s)).toBe(false);
  });

  it('kept by the save as written, no new version; damaged - the page is not there, nothing breaks', () => {
    const s = defaultSave();
    s.worlds[CARD_WORLD] = ws();
    giveCard(s.worlds[CARD_WORLD], 'desert');
    storeSave(s);
    expect(loadSave().worlds[CARD_WORLD].cards).toEqual(['camel']);
    const raw = JSON.parse(localStorage.getItem('amw-save')!);
    expect(raw.v).toBe(5);
    raw.worlds[CARD_WORLD].cards = { camel: true };
    localStorage.setItem('amw-save', JSON.stringify(raw));
    const back = loadSave();
    expect(reserveCardsOf(back)).toEqual([]);
    expect(giveCard(back.worlds[CARD_WORLD], 'desert')?.id).toBe('camel');
  });
});
