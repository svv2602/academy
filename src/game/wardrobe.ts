/**
 * The heroine's wardrobe (step 1б, the customer 2026-12-10): the pattern of her dress and the pair of shoes she wears,
 * with their colour. The model is one mesh with one texture (TECH-14): src/game/hero.ts re-paints its texels by the map
 * of zones (tools/hero/zones.mjs, ./hero-zones.json) - the dress by a pattern at each texel's point of the body, the
 * shoes (and the socks, for the boots) in one colour, keeping each texel's shading.
 *
 * Nothing here is sold: a pattern or a pair is given (the wardrobe at home, the residents of the worlds, the finds -
 * step 1в) and kept for ever in `wardrobe.owned`. The plain dress and the shoes she always had are hers from the start.
 * The colours stay free: the dress takes `save.dress` as always, the shoes any colour of the dress palette.
 */
import type { Save, WardrobeSave } from '../core/save';

/** The patterns of the dress; `plain` is the dress as it always was. */
export const PATTERNS = ['plain', 'dots', 'flowers', 'stripes', 'waves', 'candy', 'starry', 'rainbow'] as const;
export type PatternId = (typeof PATTERNS)[number];
/** The pairs of shoes; `shoes` are the ones she always had. */
export const SHOES = ['shoes', 'bow', 'boots', 'winged'] as const;
export type ShoesId = (typeof SHOES)[number];
/** What is hers without being given. */
const FREE: readonly string[] = ['plain', 'shoes'];

/** What she wears as the save holds it: a pattern or pair she does not have (or of a later version) is the plain one. */
export interface Outfit {
  pattern: PatternId;
  shoes: ShoesId;
  /** The colour of the shoes, `#rrggbb`; null - as modelled (white). */
  shoeColor: string | null;
}

const HEX = /^#[0-9a-f]{6}$/i;
const isPattern = (id: unknown): id is PatternId => (PATTERNS as readonly unknown[]).includes(id);
const isShoes = (id: unknown): id is ShoesId => (SHOES as readonly unknown[]).includes(id);

/** The wardrobe a save holds, for this version (1); null for a wardrobe of a later version (neither read nor written). */
function ours(s: Pick<Save, 'wardrobe'>): WardrobeSave | null {
  const w = s.wardrobe;
  return w && w.v === 1 ? w : w ? null : { v: 1 };
}

/** Whether she has the pattern or the pair (given, or free). */
export function hasWear(s: Pick<Save, 'wardrobe'>, id: string): boolean {
  return FREE.includes(id) || (ours(s)?.owned ?? []).includes(id);
}

/** What she wears now. */
export function outfitOf(s: Pick<Save, 'wardrobe'>): Outfit {
  const w = ours(s);
  const pattern = isPattern(w?.dress) && hasWear(s, w.dress) ? w.dress : 'plain';
  const shoes = isShoes(w?.shoes) && hasWear(s, w.shoes) ? w.shoes : 'shoes';
  const shoeColor = typeof w?.shoeColor === 'string' && HEX.test(w.shoeColor) ? w.shoeColor.toLowerCase() : null;
  return { pattern, shoes, shoeColor };
}

/** Writes a change into the save's wardrobe; false (nothing written) for a wardrobe of a later version. */
function write(s: Save, change: Partial<WardrobeSave>): boolean {
  const w = ours(s);
  if (!w) return false;
  s.wardrobe = { ...w, ...change, v: 1 };
  return true;
}

/** Puts on a pattern or a pair she has; false for one she does not have. */
export function wear(s: Save, id: string): boolean {
  if (!hasWear(s, id)) return false;
  if (isPattern(id)) return write(s, { dress: id });
  if (isShoes(id)) return write(s, { shoes: id });
  return false;
}

/** The colour of the shoes (`#rrggbb`), or null for the white they were made in. */
export function setShoeColor(s: Save, color: string | null): boolean {
  if (color !== null && !HEX.test(color)) return false;
  const w = ours(s);
  if (!w) return false;
  const { shoeColor: _, ...rest } = w;
  s.wardrobe = color === null ? { ...rest, v: 1 } : { ...rest, v: 1, shoeColor: color.toLowerCase() };
  return true;
}

/** Gives a pattern or a pair (kept for ever); false when it is already hers or unknown. */
export function giveWear(s: Save, id: string): boolean {
  if ((!isPattern(id) && !isShoes(id)) || hasWear(s, id)) return false;
  return write(s, { owned: [...(ours(s)?.owned ?? []), id] });
}

// ---- the patterns: the colour of a texel of the dress at its point of the body ----

/** A point of the body: `h` its height (model units, the model is 1.2 tall), `round` its way round the body in parts of
 * the period of the map (0..1, ./hero-zones.json `period`, 0.12). */
export interface BodyPoint { h: number; round: number }
/** The colour of a texel: `color` `#rrggbb`, `light` added to its lightness. */
export interface Paint { color: string; light: number }

const frac = (v: number) => v - Math.floor(v);
const WHITE = '#ffffff', GOLD = '#ffd54f', NIGHT = '#24306e';
/** Inside a five-pointed star of radius r centred at the cell's middle (x, y in -0.5..0.5). */
function inStar(x: number, y: number, r: number): boolean {
  const a = Math.atan2(y, x), d = Math.hypot(x, y);
  return d < r * (0.45 + 0.55 * Math.abs(Math.cos(2.5 * a)) ** 6);
}
/** The height of the skirt the rainbow runs over, from the hem up (model units). */
const RAINBOW = [0.4, 0.75] as const;
/** HSL (h in 0..1) to `#rrggbb`. */
function hslHex(h: number, s: number, l: number): string {
  const k = (n: number) => (n + h * 12) % 12, a = s * Math.min(l, 1 - l);
  const f = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return '#' + [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

/**
 * The colour of the dress at a point for the pattern, the dress's own colour `base`. A cell of a pattern is a whole part
 * of the period round the body (so the seam at her back meets itself) by a height of the same order.
 */
export function patternAt(id: PatternId, p: BodyPoint, base: string): Paint {
  const u = p.round;
  switch (id) {
    case 'dots': {                       // white dots, 4 to the period round, 3 cm up
      const x = frac(u * 4) - 0.5, y = frac(p.h / 0.03) - 0.5;
      return { color: Math.hypot(x, y) < 0.24 ? WHITE : base, light: 0 };
    }
    case 'flowers': {                    // white five-petal flowers with a yellow heart, 3 to the period, 4 cm up
      const x = frac(u * 3) - 0.5, y = frac(p.h / 0.04) - 0.5, r = Math.hypot(x, y), a = Math.atan2(y, x);
      if (r < 0.08) return { color: GOLD, light: 0 };
      return { color: r < 0.3 * (0.55 + 0.45 * Math.abs(Math.cos(2.5 * a))) ? WHITE : base, light: 0 };
    }
    case 'stripes': return { color: frac(p.h / 0.04) < 0.5 ? WHITE : base, light: 0 };
    case 'waves': {                      // white waves round the skirt
      const w = p.h + 0.006 * Math.sin(u * 8 * Math.PI);
      return { color: frac(w / 0.035) < 0.35 ? '#e8fbff' : base, light: 0 };
    }
    case 'candy': return { color: frac(u * 4 + p.h / 0.03) < 0.5 ? WHITE : base, light: 0 };   // a candy's slanting stripe
    case 'starry': {                      // gold stars on a night sky
      const x = frac(u * 2) - 0.5, y = frac(p.h / 0.06) - 0.5;
      return inStar(x, y, 0.34) ? { color: GOLD, light: 0.04 } : { color: NIGHT, light: 0 };
    }
    case 'rainbow': {                    // red at the hem to violet at the chest
      const t = Math.min(1, Math.max(0, (p.h - RAINBOW[0]) / (RAINBOW[1] - RAINBOW[0])));
      return { color: hslHex(t * 0.8, 0.85, 0.66), light: 0 };
    }
    default: return { color: base, light: 0 };
  }
}
