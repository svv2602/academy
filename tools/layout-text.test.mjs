// tools/layout-text.mjs in a real Chrome: a label that goes out of its button up, down or across is found in the
// game's font (Nunito) and in the CI runner's old one (DejaVu Sans) alike; a big digit whose glyphs fit a low button is
// not, though the line box of a font with tall ascent and descent is higher than the button (cpa-compare-3, 2026-12-02).
// DejaVu: the system's on Linux (the CI runner), else the folder of E2E_FONT's trial (~/.cache/academy/fonts/dejavu);
// without either the DejaVu half is skipped, the Nunito half never.
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromePath } from './chrome.mjs';
import { textOverButtons } from './layout-text.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const NUNITO = join(root, 'public', 'fonts', 'nunito.woff2');
const DEJAVU = join(homedir(), '.cache', 'academy', 'fonts', 'dejavu');
const face = (family, file, weight, type) => `@font-face{font-family:"${family}";font-weight:${weight};src:url(data:${type};base64,${readFileSync(file).toString('base64')})}`;

let browser, page;
beforeAll(async () => {
  browser = await chromium.launch({ executablePath: chromePath(), headless: true });
  page = await browser.newPage({ viewport: { width: 800, height: 600 } });
}, 60000);
afterAll(async () => { await browser?.close(); }, 60000);

/** The findings for one button (and maybe a line of text near it), drawn in a font. */
async function findings(css, family, html) {
  await page.setContent(`<style>${css} body{margin:0;font-family:${family}} button{border:0;padding:0;box-sizing:border-box;display:block;
    position:absolute;left:100px;top:100px;overflow:visible;font:inherit} </style>${html}`);
  // every face the page declares loaded first (fonts.ready alone can settle before a face is even asked for), and the
  // text of every button drawable in its own font - else the measure would be of a fallback and prove nothing
  const notDrawn = await page.evaluate(async () => {
    await Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
    await document.fonts.ready;
    const bad = [...document.fonts].filter((f) => f.status !== 'loaded').map((f) => `${f.family} ${f.weight}: ${f.status}`);
    for (const b of document.querySelectorAll('button')) {
      const cs = getComputedStyle(b);
      if (!document.fonts.check(`${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`, b.textContent)) bad.push(`"${b.textContent}" not in ${cs.fontFamily}`);
    }
    return bad;
  });
  if (notDrawn.length) throw new Error(`the font of the test did not load: ${notDrawn.join('; ')}`);
  return page.evaluate(textOverButtons, {});
}

/** The glyphs of a text against the line box, as the page measures them (for the message of a failed expectation). */
const metrics = (text, size) => page.evaluate(([text, size]) => {
  const b = document.querySelector('button'), c = document.createElement('canvas').getContext('2d'), cs = getComputedStyle(b);
  c.font = `${cs.fontStyle} ${cs.fontWeight} ${size}px ${cs.fontFamily}`;
  const m = c.measureText(text);
  return { text, font: c.font, fontAscent: m.fontBoundingBoxAscent, fontDescent: m.fontBoundingBoxDescent, ascent: m.actualBoundingBoxAscent, descent: m.actualBoundingBoxDescent };
}, [text, size]);

const fonts = [['Nunito', () => ({ css: face('Nunito', NUNITO, '200 1000', 'font/woff2'), family: '"Nunito"' })]];
const linuxDejaVu = process.platform === 'linux';
if (linuxDejaVu || existsSync(join(DEJAVU, 'DejaVuSans.ttf'))) {
  fonts.push(['DejaVu Sans', () => (linuxDejaVu ? { css: '', family: '"DejaVu Sans"' }
    : { css: face('DejaVu T', join(DEJAVU, 'DejaVuSans.ttf'), '400', 'font/ttf') + face('DejaVu T', join(DEJAVU, 'DejaVuSans-Bold.ttf'), '700', 'font/ttf'), family: '"DejaVu T"' })]);
}

describe.each(fonts)('labels and buttons in %s', (_, font) => {
  const draw = (html) => { const f = font(); return findings(f.css, f.family, html); };

  it('lets a big digit be in a low button: its glyphs fit, its line box need not (the compare task, 2026-12-02)', async () => {
    // as .cpa .group.digits on a phone: a digit of 62 px, line-height 1, in a button 80 px high
    expect(await draw('<button style="width:207px;height:80px;font-size:62px;font-weight:800;line-height:80px;text-align:center">5</button>')).toEqual([]);
    expect(await draw('<button style="width:207px;height:80px;font-size:62px;font-weight:800;line-height:1;display:grid;place-items:center">7</button>')).toEqual([]);
  });

  it('still finds a label taller than its button', async () => {
    const out = await draw('<button id="b" style="width:200px;height:30px;font-size:44px;line-height:30px">Да</button>');
    expect(out).toHaveLength(1);
    expect(out[0]).toMatch(/^#b: its label "Да" does not fit/);
  });

  it('still finds a label pushed out of its button up, and down', async () => {
    const up = await draw('<button id="b" style="width:200px;height:60px;font-size:20px"><span style="position:relative;top:-40px">Вгору</span></button>');
    expect(up).toHaveLength(1);
    expect(up[0]).toMatch(/^#b: its label "Вгору" does not fit/);
    const down = await draw('<button id="b" style="width:200px;height:60px;font-size:20px"><span style="position:relative;top:40px">Вниз</span></button>');
    expect(down).toHaveLength(1);
    expect(down[0]).toMatch(/^#b: its label "Вниз" does not fit/);
  });

  it('finds a breve or a tail out of the button by a little, though the line box fits the font\'s size', async () => {
    // the line box is 40 px (line-height), the button 40 px; the glyphs go out by about 0.15 of the size: the tail of у
    // below, the breve of Й above - each shifted so that only its own glyph is out
    const tail = await draw('<button id="b" style="width:200px;height:40px;font-size:40px;line-height:40px;overflow:hidden"><span style="position:relative;top:6px">ау</span></button>');
    expect(tail).toHaveLength(1);
    expect(tail[0]).toMatch(/^#b: its label "ау" does not fit/);
    const breve = await draw('<button id="b" style="width:200px;height:40px;font-size:40px;line-height:40px"><span style="position:relative;top:-6px">ЙЇ</span></button>');
    expect(breve).toHaveLength(1);
    expect(breve[0]).toMatch(/^#b: its label "ЙЇ" does not fit/);
    // a button exactly the font's size high, the line centred in it: the letters of a size fit, the tail and the breve
    // go out by themselves (a window of the font's size around the line would let them pass). The tail of у in Nunito
    // goes below that window by 0.016 of the size only (its glyph: 0.186 below the baseline, the window 0.171) - so a
    // size of 300 px, for 4.8 px out, not one that the hinting of a machine might take back
    const tight = await draw('<button id="b" style="width:400px;height:300px;font-size:300px;line-height:300px">у</button>');
    expect(tight, JSON.stringify(await metrics('у', 300))).toHaveLength(1);
    const cap = await draw('<button id="b" style="width:300px;height:120px;font-size:120px;line-height:120px">Й</button>');
    expect(cap, JSON.stringify(await metrics('Й', 120))).toHaveLength(1);
    expect(await draw('<button id="b" style="width:300px;height:120px;font-size:120px;line-height:120px">ао</button>')).toEqual([]);
    // the same words in their place fit
    expect(await draw('<button id="b" style="width:200px;height:60px;font-size:40px;line-height:60px">ау ЙЇ</button>')).toEqual([]);
  });

  it('finds a label wider than its button as before, and nothing when it fits', async () => {
    const wide = await draw('<button id="b" style="width:60px;height:44px;font-size:22px;white-space:nowrap">Перенести гру</button>');
    expect(wide).toHaveLength(1);
    expect(wide[0]).toMatch(/^#b: its label "Перенести гру" does not fit/);
    expect(await draw('<button id="b" style="width:260px;height:44px;font-size:22px;white-space:nowrap">Перенести гру</button>')).toEqual([]);
  });

  it('lets a badge placed on the button out, and finds text lying over a button not its own', async () => {
    expect(await draw('<button id="b" style="width:80px;height:60px;font-size:20px">Ок<i style="position:absolute;right:-12px;top:-12px">3</i></button>')).toEqual([]);
    const over = await draw('<button id="b" style="width:80px;height:60px">Ок</button><p id="t" style="position:absolute;left:60px;top:110px;margin:0;font-size:20px">2026-12-02</p>');
    expect(over).toHaveLength(1);
    expect(over[0]).toMatch(/^the text "2026-12-02" of #t lies over #b/);
  });
});
