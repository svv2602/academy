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

// A light card left as it is stands above the bloom's threshold, and the bloom of the top quality washes its digit out
// (1.3 : 1, the steps of the forest and the castle's lock, 2026-12-22): every sprite of such a card is tinted under it.
describe('a light card of a number in the world stays under the bloom', () => {
  const source = (f: string) => readFileSync(join(root, f), 'utf8');
  /** The linear luminance of a colour on the white card (three's luminance, what the bloom's threshold reads). */
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const threshold = Number(source('src/core/renderer.ts').match(/new UnrealBloomPass\([^;]*,\s*([\d.]+)\)\);/)![1]);
  const files = (dir: string): string[] => readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) => {
    const p = `${dir}/${e.name}`;
    return e.isDirectory() ? files(p) : /\.ts$/.test(e.name) && !/\.test\.ts$/.test(e.name) ? [p] : [];
  });
  /** The files whose numbers lie on a light card of src/core/canvas-text.ts, or of their own as light (the scales, the count). */
  const users = files('src').filter((f) => f !== 'src/core/canvas-text.ts'
    && /\b(numberTexture|numbersTexture|exampleTexture|labelSpriteMaterial)\b[^;]*from '[^']*canvas-text'|import \{[^}]*\b(numberTexture|numbersTexture|exampleTexture|labelSpriteMaterial)\b/.test(source(f)));

  it('the shared tint is under the threshold of the game', async () => {
    const { LABEL_TINT } = await import('./canvas-text');
    expect(threshold).toBeGreaterThan(0.5);
    expect(lum(LABEL_TINT)).toBeLessThan(threshold);
  });

  it('every sprite of a label there takes a tint under the threshold', () => {
    expect(users.length).toBeGreaterThan(10);
    for (const f of users) {
      const text = source(f);
      for (const [, body] of text.matchAll(/new THREE\.SpriteMaterial\(\{([^}]*)\}/g)) {
        if (!/\bmap\b/.test(body)) continue;
        const color = body.match(/\bcolor:\s*('#[0-9a-f]{6}'|[A-Z_]+)/i)?.[1];
        const hex = color?.startsWith("'") ? color.slice(1, -1) : color && text.match(new RegExp(`\\b${color} = '(#[0-9a-f]{6})'`, 'i'))?.[1];
        expect(hex && lum(hex) < threshold, `${f}: a sprite of a number with no tint under the bloom (${body.trim()}) - use labelSpriteMaterial (src/core/canvas-text.ts)`).toBe(true);
      }
    }
  });
});
