import { describe, expect, it, vi } from 'vitest';
import { defaultSave } from '../core/save';
import { BOOST } from '../core/tuning';
import { createBoost, takeBoost, tellBoost } from './boost';

describe('the boost (A5a): a star each few seconds of running, nothing at nought', () => {
  it('takes one star, never below nought', () => {
    const s = defaultSave(); s.stars = 1;
    expect(takeBoost(s)).toBe(true); expect(s.stars).toBe(0);
    expect(takeBoost(s)).toBe(false); expect(s.stars).toBe(0);
  });

  it('pays up front, then again after secPerStar seconds of running; standing still or not asking pays nothing', () => {
    const s = defaultSave(); s.stars = 5;
    const b = createBoost(), paid = vi.fn();
    expect(b.step(0.1, false, s, paid)).toBe(false);
    expect(s.stars).toBe(5);
    expect(b.step(0.1, true, s, paid)).toBe(true);
    expect(s.stars).toBe(4); expect(paid).toHaveBeenCalledTimes(1);
    // a second of it still on the first star; a stop pays nothing and keeps what is left
    for (let i = 0; i < 10; i++) b.step(0.1, true, s, paid);
    for (let i = 0; i < 100; i++) b.step(0.1, false, s, paid);
    expect(s.stars).toBe(4);
    b.step(BOOST.secPerStar - 1.15, true, s, paid);
    expect(s.stars).toBe(4);
    b.step(0.1, true, s, paid);
    b.step(0.1, true, s, paid);
    expect(s.stars).toBe(3);
  });

  it('a minute of it takes about forty stars, one at a time', () => {
    const s = defaultSave(); s.stars = 100;
    const b = createBoost(), paid = vi.fn();
    for (let i = 0; i < 600; i++) b.step(0.1, true, s, paid);
    expect(100 - s.stars).toBeGreaterThanOrEqual(37); expect(100 - s.stars).toBeLessThanOrEqual(41);
    expect(paid).toHaveBeenCalledTimes(100 - s.stars);
  });

  it('with no star she runs as always: no boost, nothing said, nothing below nought', () => {
    const s = defaultSave(); s.stars = 0;
    const b = createBoost(), paid = vi.fn();
    for (let i = 0; i < 50; i++) expect(b.step(0.1, true, s, paid)).toBe(false);
    expect(s.stars).toBe(0); expect(paid).not.toHaveBeenCalled();
  });
});

describe('the cat\'s word of the boost: once a game, from ten stars, kept with the words said once', () => {
  const host = (stars: number) => {
    const save = defaultSave(); save.stars = stars;
    const later = vi.fn(), persist = vi.fn();
    return { g: { save, speech: { later }, persist }, later, persist, save };
  };
  it('not before ten stars, not while she cannot move', () => {
    const a = host(9), b = host(10);
    tellBoost(a.g, true); tellBoost(b.g, false);
    expect(a.later).not.toHaveBeenCalled(); expect(b.later).not.toHaveBeenCalled();
  });
  it('asked at ten stars, written as told only when it really started; never again after', () => {
    const h = host(10);
    tellBoost(h.g, true);
    expect(h.later).toHaveBeenCalledTimes(1);
    const then = h.later.mock.calls[0][2].then as (said: boolean) => void;
    then(false);
    expect(h.save.pip.told ?? []).not.toContain('cat_boost');
    then(true);
    expect(h.save.pip.told).toContain('cat_boost'); expect(h.persist).toHaveBeenCalledTimes(1);
    tellBoost(h.g, true);
    expect(h.later).toHaveBeenCalledTimes(1);
  });
});
