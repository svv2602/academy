// Text drawn on a canvas in the world goes in the game's own font (src/core/canvas-text.ts): its family is the one
// src/style.css declares, every label is drawn with it, a label drawn before the font came is drawn again once it has,
// and no other file of the game sets a canvas font of its own.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const root = join(__dirname, '..', '..');

/** A 2D context that remembers the font of every text it fills. */
function fakeCanvas(log: string[]) {
  let font = '';
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (_, k) => k === 'font' ? font : k === 'fillText' ? (t: string) => log.push(`${font}|${t}`) : () => ({ addColorStop() {} }),
    set: (_, k, v) => { if (k === 'font') font = v; return true; },
  });
  return { width: 0, height: 0, getContext: () => ctx };
}

/** A document whose fonts say `ready`, and whose `load` settles when the test says so. */
function fakeDocument(log: string[], ready: boolean) {
  let settle: (faces: unknown[]) => void = () => {};
  const loaded = new Promise<unknown[]>((r) => { settle = r; });
  const fonts = { check: vi.fn(() => ready), load: vi.fn(() => loaded) };
  return { doc: { createElement: () => fakeCanvas(log), fonts }, fonts, settle };
}

describe('text on a canvas', () => {
  let log: string[];
  beforeEach(() => { log = []; vi.resetModules(); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('names the very family src/style.css declares for the game', async () => {
    const { FAMILY, canvasFont } = await import('./canvas-text');
    const css = readFileSync(join(root, 'src', 'style.css'), 'utf8');
    const families = new Set([...css.matchAll(/@font-face\s*\{[^}]*font-family:\s*"([^"]+)"/g)].map((m) => m[1]));
    // document.fonts.check says "yes" for a family no @font-face declares: a name off by a letter would pass unseen
    expect([...families]).toEqual([FAMILY]);
    expect(canvasFont(700, 72)).toBe(`700 72px "${FAMILY}", system-ui, sans-serif`);
  });

  it('draws every label of the world in it: numbers, examples, the count of the butterflies', async () => {
    const { doc } = fakeDocument(log, true);
    vi.stubGlobal('document', doc);
    const { numberTexture, exampleTexture, canvasText } = await import('./canvas-text');
    const { numberSprite } = await import('../game/fx');
    numberTexture(7); exampleTexture('13 − ? = 6', '#3b5bb8'); numberSprite(3);
    expect(log).toEqual(['700 72px "Nunito", system-ui, sans-serif|7', '700 68px "Nunito", system-ui, sans-serif|13 − ? = 6',
      '800 78px "Nunito", system-ui, sans-serif|3']);
    expect(canvasText).toEqual({ drawn: 3, fallback: 0, redrawn: 0 });
  });

  it('draws a label once more when the font comes after it, and leaves a label already thrown away', async () => {
    const { doc, fonts, settle } = fakeDocument(log, false);
    vi.stubGlobal('document', doc);
    const { numberTexture, canvasText } = await import('./canvas-text');
    const kept = numberTexture(4)!, gone = numberTexture(5)!;
    const v = kept.version;
    gone.dispose();
    expect(fonts.load).toHaveBeenCalledWith('700 72px "Nunito", system-ui, sans-serif', '4');
    settle([{}]);
    await new Promise((r) => setTimeout(r, 0));
    expect(log.filter((l) => l.endsWith('|4'))).toHaveLength(2);
    expect(log.filter((l) => l.endsWith('|5'))).toHaveLength(1);
    expect(kept.version).toBeGreaterThan(v);
    expect(canvasText).toEqual({ drawn: 2, fallback: 2, redrawn: 1 });
  });

  it('leaves the fallback when the font never comes', async () => {
    const { doc, settle } = fakeDocument(log, false);
    vi.stubGlobal('document', doc);
    const { numberTexture, canvasText } = await import('./canvas-text');
    numberTexture(9);
    settle([]);
    await new Promise((r) => setTimeout(r, 0));
    expect(log).toHaveLength(1);
    expect(canvasText.redrawn).toBe(0);
  });

  it('is the only place the game sets a canvas font (the emoji of the hub\'s arch aside)', () => {
    const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? files(p) : /\.ts$/.test(f) && !/\.test\.ts$/.test(f) ? [p] : [];
    });
    const own = files(join(root, 'src')).map((f) => [f.slice(root.length + 1), readFileSync(f, 'utf8')] as const);
    const setsFont = own.filter(([, t]) => /\.font\s*=[^=]/.test(t)).map(([f]) => f);
    expect(setsFont).toEqual(['src/core/canvas-text.ts', 'src/worlds/hub/arch-look.ts']);
    // whoever fills a text draws it through labelTexture (its font) - but the arch's emoji, a silhouette of the device's
    const fills = own.filter(([, t]) => /\bfillText\(|\bstrokeText\(/.test(t)).map(([f, t]) => [f, /\blabelTexture\(/.test(t)] as const);
    expect(fills.filter(([f, through]) => !through && f !== 'src/worlds/hub/arch-look.ts')).toEqual([]);
  });
});
