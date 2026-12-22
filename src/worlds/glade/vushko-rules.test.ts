import { describe, expect, it } from 'vitest';
import { kept, onPlot } from './layout';
import { PET_CLEAR, PET_HOMES } from './pet-homes';
import { HOMES } from './visitor-rules';
import { BURDOCK_AT, GIFT_CARROTS, VUSHKO_AT, giftWaits, takeGift, vushkoOf, vushkoVisit, type VushkoStep } from './vushko-rules';

describe('Вушко comes a step nearer on each day of her visits', () => {
  it('no rabbit, no story; the rabbit here - the first step, on the day of the visit', () => {
    const ws: Record<string, unknown> = {};
    expect(vushkoVisit(ws, false, '2026-12-21')).toBeNull();
    expect(ws.vushko).toBeUndefined();
    expect(vushkoVisit(ws, true, '2026-12-21')).toEqual({ step: 1, moved: true });
    expect(ws.vushko).toEqual({ step: 1, day: '2026-12-21' });
  });
  it('the same day again - the same step, nothing lost; a later day - one step, however many days passed', () => {
    const ws: Record<string, unknown> = { vushko: { step: 1, day: '2026-12-21' } };
    expect(vushkoVisit(ws, true, '2026-12-21')).toEqual({ step: 1, moved: false });
    expect(vushkoVisit(ws, true, '2026-12-29')).toEqual({ step: 2, moved: true });
    expect(ws.vushko).toEqual({ step: 2, day: '2026-12-29' });
    expect(vushkoVisit(ws, true, '2026-12-29')).toEqual({ step: 2, moved: false });
  });
  it('clocks put back give no step and take none', () => {
    const ws: Record<string, unknown> = { vushko: { step: 2, day: '2026-12-21' } };
    expect(vushkoVisit(ws, true, '2026-12-20')).toEqual({ step: 2, moved: false });
    expect(ws.vushko).toEqual({ step: 2, day: '2026-12-21' });
  });
  it('the third step waits for his gift; taken - the carrots in the store, the fourth on a later day; the fourth is the last', () => {
    const ws: Record<string, unknown> = { vushko: { step: 3, day: '2026-12-21' }, crops: { carrot: 1 } };
    expect(giftWaits(ws)).toBe(true);
    expect(vushkoVisit(ws, true, '2026-12-25')).toEqual({ step: 3, moved: false });
    expect(takeGift(ws)).toBe(true);
    expect(ws.crops).toEqual({ carrot: 1 + GIFT_CARROTS });
    expect(takeGift(ws)).toBe(false);                                   // once
    expect(ws.crops).toEqual({ carrot: 1 + GIFT_CARROTS });
    expect(vushkoVisit(ws, true, '2026-12-25')).toEqual({ step: 4, moved: true });
    expect(giftWaits(ws)).toBe(false);
    expect(vushkoVisit(ws, true, '2027-01-02')).toEqual({ step: 4, moved: false });
  });
  it('a story begun stays when the rabbit is not counted among the guests (a damaged list)', () => {
    const ws: Record<string, unknown> = { vushko: { step: 2, day: '2026-12-21' } };
    expect(vushkoVisit(ws, false, '2026-12-22')).toEqual({ step: 3, moved: true });
  });
  it('a damaged field reads as none and is dropped; a wrong gift mark is dropped', () => {
    for (const bad of [{ step: 5, day: '2026-12-21' }, { step: 2 }, { step: 2, day: 'вчора' }, 3, 'x', null]) {
      const ws: Record<string, unknown> = { vushko: bad };
      expect(vushkoOf(ws)).toBeNull();
      expect('vushko' in ws).toBe(false);
    }
    const ws: Record<string, unknown> = { vushko: { step: 3, day: '2026-12-21', gift: 1 } };
    expect(vushkoOf(ws)).toEqual({ step: 3, day: '2026-12-21' });
  });
  it('his places are off the plot, the wicket and the way, the family\'s yard, and clear of the guests\' and the pets\' places', () => {
    for (const s of [1, 2, 3, 4] as VushkoStep[]) {
      for (const p of [VUSHKO_AT[s], BURDOCK_AT[s]]) {
        if (!p) continue;
        expect(onPlot(p.x, p.z, 0.5), `step ${s}`).toBe(false);
        expect(kept(p.x, p.z, 0.3), `step ${s}`).toBe(false);
        for (const [id, h] of Object.entries(PET_HOMES)) expect(Math.hypot(p.x - h.x, p.z - h.z), `${s} ${id}`).toBeGreaterThan(PET_CLEAR);
        for (const [id, h] of Object.entries(HOMES)) if (id !== 'rabbit') expect(Math.hypot(p.x - h.x, p.z - h.z), `${s} ${id}`).toBeGreaterThan(3);
      }
    }
  });
});
