/**
 * The pictures of the pieces (./icons.ts): one in public/build-icons/ for every kind with a picture - every kind she can
 * put on the plot and every gift of the worlds - and none for a kind that is gone (`node tools/build-icons.mjs` takes them).
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GIFTS } from '../gifts';
import { ICON_DIR, ICON_KINDS, iconOf } from './icons';
import { PLOT_KINDS, shapeOf } from './pieces';

const DIR = join(process.cwd(), 'public', ICON_DIR);

describe('the pictures of the pieces for the strip', () => {
  it('every kind she can put and every gift has one; each is a shape of the plot', () => {
    for (const k of [...PLOT_KINDS, ...Object.values(GIFTS).flat()]) expect(ICON_KINDS, k).toContain(k);
    for (const k of ICON_KINDS) expect(shapeOf(k), k).not.toBeNull();
    expect(new Set(ICON_KINDS).size).toBe(ICON_KINDS.length);
  });
  it('a file for every kind, none for a kind that is gone: a small WebP each', () => {
    const files = existsSync(DIR) ? readdirSync(DIR).sort() : [];
    expect(files).toEqual(ICON_KINDS.map((k) => `${k}.webp`).sort());
    for (const f of files) {
      const b = readFileSync(join(DIR, f));
      expect(b.subarray(8, 12).toString(), f).toBe('WEBP');
      expect(b.length, f).toBeLessThan(16_000);
    }
  });
  it('the address of a picture is relative to the page, as the portraits of the looks are', () => {
    expect(iconOf('wall_rose')).toBe('build-icons/wall_rose.webp');
  });
});
