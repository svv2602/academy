// The portraits of the looks (tools/look-portraits.mjs): one picture for every look of src/game/looks.ts, none for a look
// that is gone, each a small square. A look added without its picture would show an empty tile on the start screen.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

const ROOT = new URL('..', import.meta.url).pathname;
const DIR = join(ROOT, 'public/looks');
const looks = [...readFileSync(join(ROOT, 'src/game/looks.ts'), 'utf8').matchAll(/\{ id: '([a-z]+)', icon:/g)].map((m) => m[1]);

describe('the portraits of the looks', () => {
  it('reads the looks of the game', () => { expect(looks).toEqual(['fairy', 'princess', 'elf', 'witch']); });
  it('has a picture for every look and none else', () => {
    const files = existsSync(DIR) ? readdirSync(DIR).sort() : [];
    expect(files).toEqual(looks.map((id) => `${id}.webp`).sort());
  });
  it('keeps each a square of 128 px under 20 KB', async () => {
    for (const id of looks) {
      const f = join(DIR, `${id}.webp`), m = await sharp(f).metadata();
      expect([m.format, m.width, m.height]).toEqual(['webp', 128, 128]);
      expect(statSync(f).size).toBeLessThan(20_000);
    }
  });
  it('is taken by the tool from the start screen of the built game', () => {
    const tool = readFileSync(join(ROOT, 'tools/look-portraits.mjs'), 'utf8');
    expect(tool).toContain("'#looks button'");
    expect(readFileSync(join(ROOT, 'src/ui/shop.ts'), 'utf8')).toContain('looks/${l.id}.webp');
  });
});
