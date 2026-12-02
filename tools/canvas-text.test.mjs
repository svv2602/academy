// The check of the labels on a canvas (tools/canvas-text.mjs), on a stand-in page: what it lets pass and what it reports.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkCanvasText } from './canvas-text.mjs';

/** A stand-in page: its count of labels, whether the game's font loads, how wide each font draws the digits. */
function page({ count = { drawn: 3, fallback: 0, redrawn: 0 }, faces = 1, nunito = 40, plain = 44 } = {}) {
  vi.stubGlobal('window', { __game: count && { canvasText: count } });
  vi.stubGlobal('document', {
    fonts: { load: async () => Array.from({ length: faces }, () => ({})) },
    createElement: () => ({ getContext: () => ({ font: '', measureText(t) { return { width: t.length * (this.font.includes('Nunito') ? nunito : plain) / 10 }; } }) }),
  });
  return (fn, ...a) => fn(...a);
}

async function run(o) {
  const errors = [], lines = [];
  vi.spyOn(console, 'log').mockImplementation((l) => lines.push(l));
  await checkCanvasText(page(o), errors, 'mobile sky');
  return { errors, lines };
}

describe('the labels on a canvas, in the game\'s font', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('passes labels drawn in Nunito, the ones drawn again after a fallback too, and says so', async () => {
    const { errors, lines } = await run({ count: { drawn: 5, fallback: 2, redrawn: 2 } });
    expect(errors).toEqual([]);
    expect(lines).toEqual(['canvas text: mobile sky: 5 label(s) drawn, all in Nunito (2 first in a fallback, drawn again); the digits 40.0 px in Nunito, 44.0 px in sans-serif']);
  });

  it('reports a label left in a fallback', async () => {
    const { errors } = await run({ count: { drawn: 5, fallback: 2, redrawn: 1 } });
    expect(errors).toEqual(['canvas text: mobile sky: 1 of 5 label(s) drawn in a fallback and never drawn again in Nunito']);
  });

  it('reports a canvas that draws the digits as sans-serif does, or a font that does not load', async () => {
    expect((await run({ nunito: 44 })).errors).toEqual(['canvas text: mobile sky: a canvas does not draw Nunito (1 face(s) loaded; the digits 44.0 px, in sans-serif 44.0 px)']);
    expect((await run({ faces: 0 })).errors[0]).toMatch(/^canvas text: mobile sky: a canvas does not draw Nunito \(0 face/);
  });

  it('reports a page with no count of its labels (no ?debug, or a game without it)', async () => {
    expect((await run({ count: null })).errors).toEqual(['canvas text: mobile sky: __game.canvasText is not there']);
  });
});
