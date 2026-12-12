// @vitest-environment happy-dom
/**
 * The gifts of the seasons (./season-gifts.ts, ../gifts.ts `paySeasonGifts`): a shape of our own a cell of the map of the
 * year, drawn by the building, given once - placed or not - and for a request done before the gifts came.
 */
import { describe, expect, it } from 'vitest';
import { defaultSave, defaultWorld, loadSave, storeSave, type Save } from '../../core/save';
import { STICKERS } from '../year-map';
import { paySeasonGifts, partsOf } from '../gifts';
import { emptyGrid, put, writeBuild } from './grid';
import { BATCH_SHAPES, roleOf, shapeGeometry, shapeOf } from './pieces';
import { familyOf, groupOf } from './mode';
import { SEASON_GIFT, SEASON_OF, SEASON_SHAPES, WINTER_GIFTS, isSeasonShape, seasonGeometry } from './season-gifts';

const tris = (g: { getIndex(): { count: number } | null; getAttribute(n: string): { count: number } }) => (g.getIndex()?.count ?? g.getAttribute('position').count) / 3;

describe('the gifts of the seasons', () => {
  it('each is a shape of its own, given by one cell of the map of the year', () => {
    const given = Object.values(SEASON_GIFT);
    expect(new Set(given).size).toBe(given.length);
    for (const [key, shape] of Object.entries(SEASON_GIFT)) {
      expect(Object.keys(STICKERS), key).toContain(key);
      expect(SEASON_OF[shape], key).toBe(key.split(':')[1]);
    }
    for (const s of SEASON_SHAPES) expect(given, s).toContain(s);
    expect(WINTER_GIFTS.map((s) => SEASON_GIFT[`${['fairy', 'forest', 'sea', 'sweet', 'sky'][WINTER_GIFTS.indexOf(s)]}:winter`])).toEqual([...WINTER_GIFTS]);
  });

  it('the building draws each: one shape of the batch, no «_» in its id, at most 600 triangles, in its cell', () => {
    for (const s of SEASON_SHAPES) {
      expect(s).not.toContain('_');
      expect(isSeasonShape(s)).toBe(true);
      expect(BATCH_SHAPES as readonly string[]).toContain(s);
      expect(shapeOf(s)).toBe(s);
      const { body, glow } = shapeGeometry(s);
      expect(body.getAttribute('color'), s).toBeTruthy();
      expect(tris(body) + (glow ? tris(glow) : 0), s).toBeLessThanOrEqual(600);
      body.computeBoundingBox();
      const b = body.boundingBox!;
      expect(b.min.y, s).toBeGreaterThanOrEqual(-0.01);
      expect(Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z), s).toBeLessThanOrEqual(0.55);
      expect(b.max.y, s).toBeLessThan(1.9);
      expect(seasonGeometry(s).body.getAttribute('position').count).toBe(body.getAttribute('position').count);
    }
  });

  it('on the plot: the ice lantern lights, the snowman and the sled are in her way, the others in nobody\'s', () => {
    expect(roleOf('icelamp')).toBe('lamp');
    expect(roleOf('snowman')).toBe('bench');
    expect(roleOf('sled')).toBe('bench');
    expect(roleOf('sugarflake')).toBe('decor');
    expect(roleOf('birdtable')).toBe('decor');
  });

  it('on the bar: the tab «Рік», a family a season', () => {
    for (const s of SEASON_SHAPES) {
      expect(familyOf(s)).toBe(SEASON_OF[s]);
      expect(groupOf(familyOf(s))).toBe('year');
    }
    expect(groupOf('bench')).toBe('yard');
  });
});

describe('a gift of a season given once', () => {
  const withSticker = (...keys: string[]): Save => {
    const s = defaultSave();
    s.year = { stickers: Object.fromEntries(keys.map((k) => [k, true as const])) };
    return s;
  };

  it('a sticker gives its gift; another sticker of no gift gives nothing; none given twice', () => {
    const s = withSticker('fairy:winter', 'hub:winter');
    expect(paySeasonGifts(s)).toEqual(['snowman']);
    expect(partsOf(s).snowman).toBe(1);
    expect(paySeasonGifts(s)).toEqual([]);
    expect(partsOf(s).snowman).toBe(1);
  });

  it('given, placed on the plot, loaded again: still one given, one on the plot, none left - and not given again', () => {
    const s = withSticker('forest:winter');
    expect(paySeasonGifts(s)).toEqual(['sled']);
    const g = emptyGrid(8, 8, 3);
    put(g, 2, 2, 'sled');
    s.worlds.glade = { ...defaultWorld(), build: writeBuild(g) } as Save['worlds'][string];
    storeSave(s);
    const again = loadSave();
    expect(paySeasonGifts(again)).toEqual([]);
    expect(partsOf(again).sled).toBe(1);
    expect(JSON.stringify((again.worlds.glade as unknown as Record<string, unknown>)?.build)).toContain('sled');
  });

  it('every sticker of the winter at once: the five gifts; every sticker of the year: the twenty', () => {
    expect(paySeasonGifts(withSticker('fairy:winter', 'forest:winter', 'sea:winter', 'sweet:winter', 'sky:winter')).sort()).toEqual([...WINTER_GIFTS].sort());
    const s = withSticker(...Object.keys(SEASON_GIFT));
    expect(paySeasonGifts(s).sort()).toEqual([...SEASON_SHAPES].sort());
    expect(SEASON_SHAPES.length).toBe(20);
  });
});
