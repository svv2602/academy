/**
 * What the magic board pays besides its star (./board-finds.ts, LEARN-32): the finds it offers, the kind taken, the
 * strokes of the chalk pictures. Mutations it must catch: a recipe's missing find not offered first, a rare find or a
 * fruit offered, a closed world's find offered, a whole picture not paying its dust, a whole picture gone at once.
 */
import { describe, expect, it } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import { BOARD_GIVES, BOARD_OFFER, PICTURES, PICTURE_DUST, STROKES, drawStroke, giveFind, offerKinds, pictureOf } from './board-finds';
import { COLLECT_KINDS, type CollectKind } from './collections';

/** A save with the worlds `open` (each its part) and the stash `stash`. */
function saveWith(open: string[], stash: Record<string, number> = {}): Save {
  const s = defaultSave();
  for (const w of open) (s.worlds as Record<string, unknown>)[w] ??= { found: [], flags: {} };
  s.stash = { ...stash };
  return s;
}

describe('the finds the board offers', () => {
  it('first the finds a recipe she sees lacks, the recipe nearest to done first', () => {
    // speed (mushroom 2, feather 1) lacks a feather only; jump (acorn 2, feather 1) lacks two acorns and a feather
    const s = saveWith(['fairy'], { mushroom: 2, butterfly: 3 });
    expect(offerKinds(s)[0]).toBe('feather');
    expect(offerKinds(s)).toHaveLength(BOARD_OFFER);
  });

  it('only kinds of open worlds, never the hub\'s rare finds, the garden\'s fruits or the pieces', () => {
    const s = saveWith(['fairy', 'hub']);
    const offered = new Set<CollectKind>();
    for (let i = 0; i < 30; i++) { for (const k of offerKinds(s)) { offered.add(k); s.stash![k] = (s.stash![k] ?? 0) + 9; } }
    for (const k of offered) {
      const d = COLLECT_KINDS[k] as { world: string; grown?: boolean };
      expect(d.world, k).toBe('fairy');
      expect(d.grown, k).not.toBe(true);
    }
    expect(offered.has('stardust')).toBe(false);
    expect(offered.has('treefeather')).toBe(false);
  });

  it('every recipe brewable: the kinds she has fewest of', () => {
    const s = saveWith(['fairy'], { mushroom: 20, feather: 20, acorn: 20, butterfly: 1 });
    expect(offerKinds(s)[0]).toBe('butterfly');
  });

  it('three different kinds, also when one recipe lacks them all', () => {
    const s = saveWith(['fairy', 'forest']);
    const k = offerKinds(s);
    expect(new Set(k).size).toBe(k.length);
    expect(k).toHaveLength(BOARD_OFFER);
  });

  it('the kind taken: BOARD_GIVES of it into the stash', () => {
    const s = saveWith(['fairy'], { acorn: 1 });
    giveFind(s, 'acorn');
    expect(s.stash!.acorn).toBe(1 + BOARD_GIVES);
  });
});

describe('the chalk pictures', () => {
  it('a stroke a session; the last of a picture pays the star dust, the whole picture stays until the next stroke', () => {
    const s: Pick<Save, 'train' | 'stash'> = {};
    expect(pictureOf(s)).toEqual({ picture: PICTURES[0], strokes: 0 });
    for (let i = 1; i < STROKES; i++) expect(drawStroke(s).whole).toBe(false);
    expect(pictureOf(s)).toEqual({ picture: PICTURES[0], strokes: STROKES - 1 });
    expect(s.stash?.stardust).toBeUndefined();
    expect(drawStroke(s).whole).toBe(true);
    expect(s.stash?.stardust).toBe(PICTURE_DUST);
    expect(pictureOf(s)).toEqual({ picture: PICTURES[0], strokes: STROKES });
    drawStroke(s);
    expect(pictureOf(s)).toEqual({ picture: PICTURES[1], strokes: 1 });
  });

  it('after the last picture the first again', () => {
    expect(pictureOf({ train: { days: 0, last: '', paid: 0, drawn: STROKES * PICTURES.length + 1 } })).toEqual({ picture: PICTURES[0], strokes: 1 });
  });
});
