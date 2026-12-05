// tools/chrome.mjs: where Chrome is and how it reaches the video card on each machine, and that no tool names either
// on its own (a path or a flag written into one tool is what kept the walkthrough from starting on a Mac).
import { describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { GL_ARGS, TAB_WINDOW, VIEWPORTS, awakeCommand, chromePath, fontLine, fontOf, fontStyle, glArgs, weightOf } from './chrome.mjs';
import { SIZES } from './world-pieces.mjs';

const here = dirname(fileURLToPath(import.meta.url));

describe('tools/chrome.mjs', () => {
  it('starts the Chrome of the platform', () => {
    expect(chromePath({}, 'linux')).toBe('/usr/bin/google-chrome');
    expect(chromePath({}, 'darwin')).toBe('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
  });

  it('takes Linux\'s place on a platform it does not know', () => {
    expect(chromePath({}, 'freebsd')).toBe('/usr/bin/google-chrome');
  });

  it('starts the browser CHROME names on any platform', () => {
    expect(chromePath({ CHROME: '/opt/chrome' }, 'linux')).toBe('/opt/chrome');
    expect(chromePath({ CHROME: '/opt/chrome' }, 'darwin')).toBe('/opt/chrome');
  });

  it('keeps the flags of Linux, the CI runner\'s too, as they were', () => {
    expect(glArgs('linux')).toEqual({
      gl: ['--use-angle=gl', '--enable-gpu'],
      swiftshader: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    });
  });

  it('reaches the video card of a Mac through Metal: with OpenGL a headless Chrome draws there in software', () => {
    expect(glArgs('darwin').gl).toEqual(['--use-angle=metal', '--enable-gpu']);
    expect(glArgs('darwin').swiftshader).toEqual(glArgs('linux').swiftshader);
  });

  it('gives the flags of this machine', () => {
    expect(GL_ARGS).toEqual(glArgs(process.platform));
  });

  it('keeps a Mac awake for the life of the run, its display on too (dark, it draws no frames), and asks nothing of another machine', () => {
    expect(awakeCommand(4242, 'darwin')).toEqual(['caffeinate', ['-d', '-i', '-w', '4242']]);
    expect(awakeCommand(4242, 'linux')).toBeNull();
  });

  it('is the only tool that names the path of Chrome or a drawing flag', () => {
    const own = /google-chrome|Google Chrome\.app|--use-angle=|--enable-unsafe-swiftshader/;
    const wrong = readdirSync(here)
      .filter((f) => f.endsWith('.mjs') && !f.endsWith('.test.mjs') && f !== 'chrome.mjs')
      .filter((f) => own.test(readFileSync(join(here, f), 'utf8')));
    expect(wrong).toEqual([]);
  });

  // The phone lying is the installed game on the customer's S22 (2026-12-05): 832×384, not the 844×390 the tools had
  // written each its own - the card of the magic board scrolled there and no walkthrough saw it.
  it('gives the window of every size, the phone lying the S22\'s; no tool writes a window of its own', () => {
    expect(Object.keys(VIEWPORTS)).toEqual(SIZES);
    expect(VIEWPORTS.mobile).toEqual({ width: 832, height: 384 });
    expect(VIEWPORTS['mobile-portrait']).toEqual({ width: 390, height: 844 });
    // a tab of Chrome held sideways on the S22: no size of its own, only its start screen is measured (the block tab-start)
    expect(TAB_WINDOW).toEqual({ width: 757, height: 298 });
    expect(Object.values(VIEWPORTS)).not.toContainEqual(TAB_WINDOW);
    // the phone lying written out (either size), as a window or as a list of the sizes; another window of a tool for a
    // person (a close-up, the budget at 1280×720) is its own business
    const own = [/\{\s*width:\s*(?:844|832)\s*,\s*height:\s*(?:390|384)\b/, /\[\s*'mobile'\s*,\s*\d{3,4}\s*,\s*\d{3,4}\s*\]/, /\b844\s*[x×]\s*390\b/];
    const wrong = readdirSync(here)
      .filter((f) => f.endsWith('.mjs') && f !== 'chrome.mjs' && f !== 'chrome.test.mjs')
      .filter((f) => { const text = readFileSync(join(here, f), 'utf8'); return own.some((r) => r.test(text)); });
    expect(wrong).toEqual([]);
  });

  it('is asked by every tool that starts a browser', () => {
    const wrong = readdirSync(here)
      .filter((f) => f.endsWith('.mjs') && !f.endsWith('.test.mjs'))
      .filter((f) => {
        const text = readFileSync(join(here, f), 'utf8');
        return /chromium\.launch\(/.test(text) && !/chromePath\(\)/.test(text);
      });
    expect(wrong).toEqual([]);
  });
});

describe('E2E_FONT: the font the layout is measured with', () => {
  // A font file of the least the tools read: the sfnt header, one table record and an OS/2 table with its weight class
  // (offset 4) and fsSelection (offset 62, bit 0 - italic).
  const sfnt = (weight, italic = false) => {
    const b = Buffer.alloc(12 + 16 + 78);
    b.writeUInt32BE(0x00010000, 0); b.writeUInt16BE(1, 4);
    b.write('OS/2', 12, 'latin1'); b.writeUInt32BE(28, 20); b.writeUInt32BE(78, 24);
    b.writeUInt16BE(weight, 28 + 4); b.writeUInt16BE(italic ? 1 : 0x40, 28 + 62);
    return b;
  };
  const folder = (files) => {
    const d = mkdtempSync(join(tmpdir(), 'e2e-font-'));
    for (const [f, bytes] of Object.entries(files)) writeFileSync(join(d, f), bytes);
    return d;
  };

  it('measures with the machine\'s own fonts unless told, on every machine', () => {
    expect(fontOf({})).toEqual({ name: 'none', faces: [], where: 'system' });
    expect(fontOf({ E2E_FONT: 'none' }).name).toBe('none');
    expect(fontLine(fontOf({}))).toBe('font: none (system)');
    expect(fontStyle(fontOf({}))).toBe('');
  });

  it('takes a folder of a static family, each upright file for the weight its OS/2 table names', () => {
    const d = folder({ 'Sans.ttf': sfnt(400), 'Sans-Bold.ttf': sfnt(700), 'Sans-Oblique.ttf': sfnt(400, true), 'LICENSE': 'text' });
    const f = fontOf({ E2E_FONT: d });
    expect(f.faces.map((x) => [x.path, x.weight])).toEqual([[join(d, 'Sans-Bold.ttf'), '700'], [join(d, 'Sans.ttf'), '400']]);
    expect(fontLine(f)).toBe(`font: ${basename(d)} (${d})`);
    const css = fontStyle(f);
    expect(css.match(/@font-face/g)).toHaveLength(2);
    expect(css).toMatch(/font-weight:700;src:url\(data:font\/ttf;base64,.*font-weight:400;src:url\(data:font\/ttf;base64,/);
    expect(css).toMatch(/\*,\*::before,\*::after\{font-family:"E2E font"!important\}#fps,#tuneText,\.pcode textarea\{font-family:monospace!important\}$/);
  });

  it('takes one font file for every weight', () => {
    const d = folder({ 'Var.woff2': 'wOF2' });
    const f = fontOf({ E2E_FONT: join(d, 'Var.woff2') });
    expect([f.name, f.faces.length, f.faces[0].weight]).toEqual(['Var.woff2', 1, '1 1000']);
    expect(fontStyle(f)).toMatch(/^@font-face\{font-family:"E2E font";font-weight:1 1000;src:url\(data:font\/woff2;base64,/);
  });

  it('stops on a value it does not know, instead of measuring silently with the machine\'s fonts', () => {
    for (const v of ['dejavu', 'roboto', 'yes', '1']) expect(() => fontOf({ E2E_FONT: v }), v).toThrow(/bad E2E_FONT/);
    expect(() => fontOf({ E2E_FONT: '/nowhere/Roboto.ttf' })).toThrow(/no such font file or folder/);
    expect(() => fontOf({ E2E_FONT: folder({ 'a.txt': 'x' }) })).toThrow(/no upright \.ttf or \.otf/);
    expect(() => fontOf({ E2E_FONT: folder({ 'A.ttf': sfnt(400), 'B.ttf': sfnt(400) }) })).toThrow(/two files of the weight 400/);
    const notFont = folder({ 'notes.txt': 'x' });
    expect(() => fontOf({ E2E_FONT: join(notFont, 'notes.txt') })).toThrow(/bad E2E_FONT/);
  });

  it('reads the weight and the slant of a font file, or nothing without an OS/2 table', () => {
    expect(weightOf(sfnt(800))).toEqual({ weight: 800, italic: false });
    expect(weightOf(sfnt(400, true))).toEqual({ weight: 400, italic: true });
    const none = Buffer.alloc(12); none.writeUInt32BE(0x00010000, 0);
    expect(weightOf(none)).toBe(null);
  });

  it('is put into the pages of every tool that measures the layout', () => {
    for (const f of ['shot.mjs', 'failures.mjs']) {
      const text = readFileSync(join(here, f), 'utf8');
      const contexts = text.match(/\.newContext\(/g)?.length ?? 0;
      expect(text.match(/await useFont\(/g)?.length ?? 0, f).toBe(contexts);
      expect(text, f).toMatch(/textOverButtons/);
    }
  });
});
