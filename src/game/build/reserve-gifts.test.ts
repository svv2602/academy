// @vitest-environment happy-dom
/**
 * The pieces of the reserve (./reserve-gifts.ts, ../gifts.ts `payReserveGifts`): a shape of our own a baby saved, drawn by
 * the building, given once - placed or not - and for a baby saved before the pieces came.
 */
import { describe, expect, it } from 'vitest';
import { defaultSave, defaultWorld, loadSave, storeSave, type Save } from '../../core/save';
import { BABY_IDS, RESCUE_WORLD } from '../rescued';
import { payReserveGifts, partsOf } from '../gifts';
import { emptyGrid, put, writeBuild } from './grid';
import { BATCH_SHAPES, roleOf, shapeGeometry, shapeOf } from './pieces';
import { familyOf, groupOf, ICON } from './mode';
import { tallOf } from './roof';
import { ICON_KINDS } from './icons';
import { SEASON_SHAPES } from './season-gifts';
import { RESERVE_FAMILY, RESERVE_GIFT, RESERVE_SHAPES, RESERVE_TALL, isReserveShape, reserveGeometry } from './reserve-gifts';
import { t, type Key } from '../../ui/strings';

const tris = (g: { getIndex(): { count: number } | null; getAttribute(n: string): { count: number } }) => (g.getIndex()?.count ?? g.getAttribute('position').count) / 3;
const saved = (...babies: string[]): Save => {
  const s = defaultSave();
  s.worlds[RESCUE_WORLD] = { ...defaultWorld(), rescued: babies } as Save['worlds'][string];
  return s;
};

describe('the pieces of the reserve', () => {
  it('five, one a baby saved, none another gift\'s', () => {
    expect(Object.keys(RESERVE_GIFT).sort()).toEqual([...BABY_IDS].sort());
    const given = Object.values(RESERVE_GIFT);
    expect(new Set(given).size).toBe(5);
    expect([...given].sort()).toEqual([...RESERVE_SHAPES].sort());
    for (const s of RESERVE_SHAPES) expect(SEASON_SHAPES as readonly string[]).not.toContain(s);
  });

  it('the building draws each: one shape of the batch, no «_» in its id, at most 600 triangles, in its cell, as tall as its column says', () => {
    for (const s of RESERVE_SHAPES) {
      expect(s).not.toContain('_');
      expect(isReserveShape(s)).toBe(true);
      expect(BATCH_SHAPES as readonly string[]).toContain(s);
      expect(shapeOf(s)).toBe(s);
      const { body } = shapeGeometry(s);
      expect(body.getAttribute('color'), s).toBeTruthy();
      expect(tris(body), s).toBeLessThanOrEqual(600);
      body.computeBoundingBox();
      const b = body.boundingBox!;
      expect(b.min.y, s).toBeGreaterThanOrEqual(-0.01);
      expect(Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z), s).toBeLessThanOrEqual(0.55);
      expect(b.max.y, s).toBeLessThanOrEqual(RESERVE_TALL[s] + 0.02);
      expect(b.max.y, s).toBeGreaterThan(RESERVE_TALL[s] - 0.25);
      expect(tallOf(s)).toBe(RESERVE_TALL[s]);
      expect(reserveGeometry(s).body.getAttribute('position').count).toBe(body.getAttribute('position').count);
    }
  });

  it('on the plot: the cactus and the floe in her way, the others in nobody\'s; on the bar the pen\'s family in the garden\'s tab', () => {
    expect(roleOf('cactus')).toBe('bench');
    expect(roleOf('floe')).toBe('bench');
    for (const s of ['trailcam', 'burrow', 'reeds']) expect(roleOf(s)).toBe('decor');
    for (const s of RESERVE_SHAPES) {
      expect(familyOf(s)).toBe(RESERVE_FAMILY);
      expect(familyOf(s)).toBe(familyOf('pen'));
      expect(groupOf(familyOf(s))).toBe('garden');
      expect(ICON[s], s).toBeTruthy();
      expect(ICON_KINDS).toContain(s);
      expect(t(`part_${s}` as Key), s).not.toBe(`part_${s}`);
    }
  });
});

describe('a piece of the reserve given once', () => {
  it('a baby saved gives its land\'s piece; none given twice; a save with no reserve gives nothing', () => {
    expect(payReserveGifts(defaultSave())).toEqual([]);
    const s = saved('marmot');
    expect(payReserveGifts(s)).toEqual(['burrow']);
    expect(partsOf(s).burrow).toBe(1);
    expect(payReserveGifts(s)).toEqual([]);
    expect(partsOf(s).burrow).toBe(1);
  });

  it('given, placed on the plot, loaded again: still one given, one on the plot - and not given again', () => {
    const s = saved('fennec');
    expect(payReserveGifts(s)).toEqual(['cactus']);
    const g = emptyGrid(8, 8, 3);
    put(g, 2, 2, 'cactus');
    s.worlds.glade = { ...defaultWorld(), build: writeBuild(g) } as Save['worlds'][string];
    storeSave(s);
    const again = loadSave();
    expect(payReserveGifts(again)).toEqual([]);
    expect(partsOf(again).cactus).toBe(1);
    expect(JSON.stringify((again.worlds.glade as unknown as Record<string, unknown>)?.build)).toContain('cactus');
  });

  it('the five saved: the five pieces; an id of a later build is passed by', () => {
    expect(payReserveGifts(saved(...BABY_IDS, 'owlet')).sort()).toEqual([...RESERVE_SHAPES].sort());
  });
});
