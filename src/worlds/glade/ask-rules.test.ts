import { describe, expect, it } from 'vitest';
import { emptyEdges, putEdge, type Edges } from '../../game/build/edges';
import { emptyGrid, erase, put, type Grid } from '../../game/build/grid';
import { ASKS } from './ask-list';
import { askBuilt, askDue, askOn, askPlaces, asksDone, endAsk, lowerBase, noCarrot, settled, takeAsk } from './ask-rules';
import { vushkoOf, vushkoVisit } from './vushko-rules';

/**
 * What Вушко asks for once settled (./ask-rules.ts): the order and the days, the mark of what she had, what counts as each
 * thing on the plots, damaged and old saves.
 */
const at4 = (ask?: unknown): Record<string, unknown> => ({ vushko: { step: 4, day: '2026-12-21', gift: true, ...(ask === undefined ? {} : { ask }) } });
const stand = (kind: Parameters<typeof askPlaces>[0], g: Grid, e: Edges = emptyEdges(g.w, g.d, g.h)) => askPlaces(kind, g, e).length;

describe('the days of his asks', () => {
  it('not before his fourth step; the first on a day later than it began', () => {
    for (const step of [1, 2, 3]) {
      const ws = { vushko: { step, day: '2026-12-01' } };
      expect([settled(ws), askDue(ws, '2026-12-30')], `step ${step}`).toEqual([false, null]);
    }
    expect([settled({}), askDue({}, '2026-12-30')]).toEqual([false, null]);
    const ws = at4();
    expect(settled(ws)).toBe(true);
    expect(askDue(ws, '2026-12-21')).toBeNull();
    expect(askDue(ws, '2026-12-20')).toBeNull();                          // the clocks put back
    expect(askDue(ws, '2026-12-22')).toEqual({ kind: 'carrot', n: 1 });
    expect(ws).toEqual(at4());                                            // asking writes nothing
  });
  it('seven in order, one a day, then the carrot alone, a day at a time', () => {
    const ws = at4(), order: string[] = [];
    for (let d = 22; d <= 31; d++) {
      const day = `2026-12-${d}`, due = askDue(ws, day)!;
      order.push(`${due.kind} ${due.n}`);
      takeAsk(ws, 5);
      expect(askDue(ws, day), 'one that is hers: no other').toBeNull();
      expect(askOn(ws)).toEqual(due);
      endAsk(ws, day);
      expect([askOn(ws), askDue(ws, day)], day).toEqual([null, null]);    // one a day at most
    }
    expect(order).toEqual(['carrot 1', 'path 3', 'beds 2', 'flowers 1', 'lamp 1', 'fence 4', 'house 1', 'carrot 1', 'carrot 1', 'carrot 1']);
    expect(asksDone(ws)).toBe(ASKS.length);
  });
  it('one that is hers waits however long; done late, the next is due the day after it was done, however many days were missed', () => {
    const ws = at4({ n: 1, day: '2026-12-22' });
    takeAsk(ws, 0);
    expect(askOn(ws)?.kind).toBe('path');
    expect(askDue(ws, '2027-03-01')).toBeNull();
    endAsk(ws, '2027-03-01');
    expect(askDue(ws, '2027-03-01')).toBeNull();
    expect(askDue(ws, '2027-03-09')?.kind).toBe('beds');
  });
  it('clocks put back: one done then does not bring the next sooner, nothing done is lost', () => {
    const ws = at4({ n: 3, day: '2026-12-25' });
    takeAsk(ws, 0); endAsk(ws, '2026-12-10');
    expect(vushkoOf(ws)!.ask).toEqual({ n: 4, day: '2026-12-25' });
    expect(askDue(ws, '2026-12-11')).toBeNull();
    expect(askDue(ws, '2026-12-26')?.kind).toBe('lamp');
  });
  it('taken twice or ended when none is hers - nothing changes', () => {
    const ws = at4({ n: 1, day: '2026-12-22' });
    endAsk(ws, '2026-12-23');
    expect(vushkoOf(ws)!.ask).toEqual({ n: 1, day: '2026-12-22' });
    takeAsk(ws, 2); takeAsk(ws, 9);
    expect(vushkoOf(ws)!.ask).toEqual({ n: 1, day: '2026-12-22', on: true, base: 2 });
  });
  it('his visits of later days keep his step and his asks', () => {
    const ws = at4({ n: 2, day: '2026-12-22', on: true, base: 1 }), before = JSON.stringify(ws);
    expect(vushkoVisit(ws, true, '2026-12-30')).toEqual({ step: 4, moved: false });
    expect(JSON.stringify(ws)).toBe(before);
  });
});

describe('the mark of what she had', () => {
  it('new ones over what stood; what stood taken away takes the mark down with it', () => {
    const ws = at4({ n: 1, day: '2026-12-22' });
    takeAsk(ws, 5);
    expect([askBuilt(ws, 5), askBuilt(ws, 7), askBuilt(ws, 8)]).toEqual([false, false, true]);
    expect(lowerBase(ws, 6)).toBe(false);
    expect(lowerBase(ws, 0)).toBe(true);                                  // the old path taken up whole
    expect([askBuilt(ws, 2), askBuilt(ws, 3)]).toEqual([false, true]);    // three new ones do
    expect(lowerBase(ws, 3)).toBe(false);
  });
  it('the carrot has none: never done by what stands', () => {
    const ws = at4();
    takeAsk(ws, 7);
    expect(vushkoOf(ws)!.ask).toEqual({ n: 0, day: '2026-12-21', on: true });
    expect([askBuilt(ws, 99), lowerBase(ws, 0)]).toEqual([false, false]);
  });
});

describe('what counts as each thing', () => {
  const row = (...kinds: string[]) => { const g = emptyGrid(8, 8, 3); kinds.forEach((k, i) => { expect(put(g, i, 0, k), k).toBe(true); }); return g; };
  it('the plain piece, its colours and the gifts of its kind; other pieces not', () => {
    expect(stand('path', row('path', 'path_rose', 'path_gold', 'floor', 'cloudstep'))).toBe(3);
    expect(stand('beds', row('bed', 'bed', 'flowerbed', 'cot'))).toBe(2);
    expect(stand('flowers', row('flowerbed', 'coralbed', 'bed', 'lollyflowers'))).toBe(2);
    expect(stand('lamp', row('lamp', 'belllamp', 'candylamp', 'icelamp', 'vane'))).toBe(4);
    expect(stand('fence', row('fence', 'fence_sky', 'shellfence', 'gate', 'wall'))).toBe(3);
    expect(stand('carrot', row('bed'))).toBe(0);
  });
  it('a piece\'s place is the middle of its cell', () => {
    const g = emptyGrid(8, 8, 3);
    put(g, 3, 6, 'lamp');
    expect(askPlaces('lamp', g, emptyEdges(8, 8, 3))).toEqual([{ x: 3.5, z: 6.5, key: '3,6,0' }]);
  });
  /** A room of one cell at (3, 3), walls in cells round it, a door in the middle of its front - or a wall. */
  const room = (front: string) => {
    const g = emptyGrid(8, 8, 3);
    for (let x = 2; x <= 4; x++) for (let z = 2; z <= 4; z++) if (x !== 3 || z !== 3) put(g, x, z, x === 3 && z === 4 ? front : 'wall');
    return g;
  };
  it('a house: a door and a roof over a room, in cells', () => {
    const g = room('door');
    expect(stand('house', g)).toBe(1);
    expect(stand('house', room('wall_rose')), 'a room with no door').toBe(0);
    erase(g, 2, 3);
    expect(stand('house', g), 'a wall taken away: no room, no roof').toBe(0);
    const lone = emptyGrid(8, 8, 3);
    put(lone, 1, 1, 'door');
    expect(stand('house', lone), 'a door alone').toBe(0);
  });
  it('the same with the walls on the edges', () => {
    const g = emptyGrid(8, 8, 3), e = emptyEdges(8, 8, 3);
    putEdge(e, 'x', 3, 3, 'wall'); putEdge(e, 'x', 4, 3, 'wall'); putEdge(e, 'z', 3, 3, 'wall');
    putEdge(e, 'z', 6, 6, 'door');                                        // one of no house
    expect(stand('house', g, e)).toBe(0);
    putEdge(e, 'z', 4, 3, 'door');
    expect(askPlaces('house', g, e)).toEqual([{ x: 3.5, z: 4, key: 'z4,3,0' }]);
  });
  it('a door more in the house she has does it; so does a second house', () => {
    const g = room('door'), ws = at4({ n: 6, day: '2026-12-22' });
    takeAsk(ws, stand('house', g));
    expect(askBuilt(ws, stand('house', g))).toBe(false);
    erase(g, 3, 2); put(g, 3, 2, 'door');
    expect(askBuilt(ws, stand('house', g))).toBe(true);
  });
});

describe('a damaged or an old field', () => {
  it('a damaged field of the asks is dropped alone: his step stays, the asks begin anew', () => {
    for (const bad of [null, 'x', 3, [], { n: -1, day: '2026-12-22' }, { n: 8, day: '2026-12-22' }, { n: 1.5, day: '2026-12-22' }, { n: 1 }, { n: 1, day: 'вчора' }]) {
      const ws = at4(bad);
      expect(vushkoOf(ws), JSON.stringify(bad)).toEqual({ step: 4, day: '2026-12-21', gift: true });
      expect(askDue(ws, '2026-12-23')?.kind).toBe('carrot');
    }
  });
  it('a damaged mark of the one that is hers: what is done stays, the ask comes again', () => {
    for (const bad of [{ on: true }, { on: true, base: -2 }, { on: true, base: 'x' }, { on: 1, base: 2 }, { base: 2 }]) {
      const ws = at4({ n: 2, day: '2026-12-22', ...bad });
      expect(vushkoOf(ws)!.ask, JSON.stringify(bad)).toEqual({ n: 2, day: '2026-12-22' });
      expect(askDue(ws, '2026-12-23')?.kind).toBe('beds');
    }
    const ws = at4({ n: 0, day: '2026-12-22', on: true, base: 4 });
    expect(vushkoOf(ws)!.ask).toEqual({ n: 0, day: '2026-12-22', on: true });   // the carrot has no mark
  });
  it('a save of before the asks: the field absent, he asks from the day after his last step', () => {
    const ws: Record<string, unknown> = { vushko: { step: 4, day: '2026-12-21', gift: true } };
    expect(vushkoOf(ws)).toEqual({ step: 4, day: '2026-12-21', gift: true });
    expect([asksDone(ws), askOn(ws), askDue(ws, '2027-01-05')?.kind]).toEqual([0, null, 'carrot']);
  });
});

describe('no way to a carrot', () => {
  it('none in the store, in her hands or growing on either plot', () => {
    expect(noCarrot({}, {})).toBe(true);
    expect(noCarrot({ crops: { carrot: 1 } }, {})).toBe(false);
    expect(noCarrot({}, { carrot: 1 })).toBe(false);
    expect(noCarrot({ beds: { '1,1': { plant: 'carrot', steps: 0, day: '2026-12-21' } } }, {})).toBe(false);
    expect(noCarrot({ north: { beds: { '1,1': { plant: 'carrot', steps: 0, day: '2026-12-21' } } } }, {})).toBe(false);
    expect(noCarrot({ crops: { pumpkin: 2 }, beds: { '1,1': { plant: 'pumpkin', steps: 0, day: '2026-12-21' } }, north: null }, { pumpkin: 1 })).toBe(true);
  });
});
