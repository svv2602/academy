import { describe, expect, it } from 'vitest';
import { BEAT, BOW_PINK, BOW_WHITE, bowColour, bowGeometry, wingGeometry } from './hero-feet';

const tris = (g: { getAttribute(n: string): { count: number } }) => g.getAttribute('position').count / 3;

describe('the shapes on her shoes (step 1г of the wardrobe)', () => {
  it('the bow: pink on the white shoes and on a white-ish colour, white on a coloured pair', () => {
    expect(bowColour(null)).toBe(BOW_PINK);
    expect(bowColour('#ffffff')).toBe(BOW_PINK);
    expect(bowColour('#ff5a5f')).toBe(BOW_WHITE);
    expect(bowColour('#5cc8ff')).toBe(BOW_WHITE);
  });
  it('small: a bow and a pair of wings within 100 triangles each, about the size asked', () => {
    for (const g of [bowGeometry(0.06), wingGeometry(0.09)]) {
      expect(tris(g)).toBeLessThanOrEqual(100);
      g.computeBoundingBox();
      const b = g.boundingBox!;
      expect(Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z)).toBeLessThan(0.12);
    }
  });
  it('the wings beat faster in the air than on the ground', () => {
    expect(BEAT.air).toBeGreaterThan(BEAT.ground * 3);
    expect(BEAT.swing).toBeLessThan(0.6);
  });
});
