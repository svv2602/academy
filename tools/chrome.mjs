// Where Chrome is and how it reaches the video card - one place for every tool that starts a browser (tools/shot.mjs,
// tools/worlds.mjs, the measuring scripts). The answer depends on the machine:
//   Linux (the CI runner too): /usr/bin/google-chrome, the card through ANGLE's OpenGL (--use-angle=gl).
//   macOS: Chrome of /Applications, the card through ANGLE's Metal. With --use-angle=gl a headless Chrome on a Mac
//          silently draws in software (SwiftShader) - measured 2026-12-01, Chrome 158 on Apple silicon.
// CHROME=<path> names another browser on any machine.
// A Mac also has to be kept awake for a long run (awakeCommand): asleep, it draws a frame in two seconds and the waits
// of a scenario run out one after another - seen 2026-12-01 with the lid closed on battery; with its display dark it
// draws none - seen 2026-12-04 - so the display is kept on too.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';

const PATHS = {
  darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  linux: '/usr/bin/google-chrome',
};

/**
 * The window of each size, CSS px - every tool that opens the game takes it from here (tools/chrome.test.mjs).
 * `mobile` is the installed game on the customer's phone, a Galaxy S22: fullscreen and always lying (the manifest's
 * «fullscreen» and «landscape»), 832×384 - measured 2026-12-05. It was 844×390 until then, a phone it is not: the card of
 * the magic board had 3 px to spare there and scrolled on the S22. The pixel ratio stays the tools' own (2 for a phone):
 * the game draws at most 2 (src/core/renderer.ts) and the layout is measured in CSS px - at 2 and at the S22's 2.8125 the
 * same lines came out (2026-12-05). `mobile-portrait` is a tab of the browser held upright (the installed game has none).
 */
/**
 * A tab of Chrome held sideways on the S22: its window less the browser's bars, 757×298 (measured 2026-12-05). Not a size
 * of the walkthrough - only its start screen is measured there (the block tab-start; the customer: «Только стартовый
 * экран»): the game is played installed, and a tab is where it is found before that.
 */
export const TAB_WINDOW = { width: 757, height: 298 };
export const VIEWPORTS = {
  mobile: { width: 832, height: 384 },
  desktop: { width: 1280, height: 720 },
  'desktop-tall': { width: 1280, height: 800 },
  'mobile-portrait': { width: 390, height: 844 },
};

/** The browser to start: CHROME of the environment, else the usual place of this platform (Linux's for an unknown one). */
export function chromePath(env = process.env, platform = process.platform) {
  return env.CHROME || PATHS[platform] || PATHS.linux;
}

/** Chrome's drawing flags by the value of E2E_GL: `gl` - the machine's video card, `swiftshader` - software. */
export function glArgs(platform = process.platform) {
  return {
    gl: [platform === 'darwin' ? '--use-angle=metal' : '--use-angle=gl', '--enable-gpu'],
    swiftshader: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  };
}

/** The flags of this machine. */
export const GL_ARGS = glArgs();

/**
 * The command that keeps this machine awake while the process `pid` lives, or null where none is needed. On a Mac it is
 * `caffeinate`: no idle sleep, and the display kept on too (`-d`). With the display dark a headless Chrome on a Mac stops
 * drawing frames - measured 2026-12-04 on 68d68a58: a run under `caffeinate -i` lost its frames when pmset logged
 * «Display is turned off» (displaysleep 3 min), en-tasks and five parts of worlds failed on their waits; the same run
 * under `caffeinate -dis` passed with the display on. A closed lid on battery puts a Mac to sleep whatever is asked - a
 * run does not survive that.
 */
export function awakeCommand(pid = process.pid, platform = process.platform) {
  return platform === 'darwin' ? ['caffeinate', ['-d', '-i', '-w', String(pid)]] : null;
}

// ---- E2E_FONT: the font every text of the page is drawn with while a tool measures the layout ----
// The game carries its own font (Nunito and eight signs of Noto, public/fonts/, src/style.css - customer 2026-12-02), so
// a Mac, the CI runner and a phone draw its text alike; only the colour emoji are the machine's. Before it, each drew
// with what it had - a Mac Comic Sans MS and SF, the runner DejaVu Sans, a phone Roboto - and a layout green on a Mac
// came back red from the runner (57a74b1). E2E_FONT is left for a trial: how the screens lay out in another font (the
// runner's old DejaVu, the phone's Roboto, a font the game might take).
//   E2E_FONT unset or none   the machine's own fonts
//   E2E_FONT=<file>          one font file (.ttf, .otf, .woff, .woff2) for every weight - a variable font draws them all
//   E2E_FONT=<folder>        the .ttf / .otf files of one family, each for the weight its OS/2 table names (an italic
//                            one is left out) - the regular and the bold of a static font, so that the bold is the
//                            font's own and not one Chrome makes up (wider than the real one)
// Anything else is an error, not a silent "none". The page gets a style before its own code (an init script of the
// context): @font-face from the files' bytes (data: addresses - no request, also offline) and that family for every
// element, inline styles too; the monospace debug lines keep monospace.
const FONT_FILE = /\.(ttf|otf|woff2?)$/i;
const SFNT = /\.(ttf|otf)$/i;

/** The weight class and whether it is italic, read from the OS/2 table of a .ttf / .otf file; null when it has none. */
export function weightOf(bytes) {
  const n = bytes.readUInt16BE(4);
  for (let i = 0; i < n; i++) {
    const rec = 12 + i * 16;
    if (bytes.toString('latin1', rec, rec + 4) !== 'OS/2') continue;
    const at = bytes.readUInt32BE(rec + 8);
    return { weight: bytes.readUInt16BE(at + 4), italic: (bytes.readUInt16BE(at + 62) & 1) === 1 };
  }
  return null;
}

/** The font of a run: { name, faces: [{ path, weight }], where } by E2E_FONT; throws on a value it does not know. */
export function fontOf(env = process.env) {
  const v = env.E2E_FONT ?? '';
  if (v === '' || v === 'none') return { name: 'none', faces: [], where: 'system' };
  const path = resolve(v);
  if (!existsSync(path)) {
    if (FONT_FILE.test(v) || v.includes('/')) throw new Error(`E2E_FONT="${v}": no such font file or folder`);
    throw new Error(`bad E2E_FONT="${v}": expected none, the path of a font file (.ttf, .otf, .woff, .woff2) or of a folder of them`);
  }
  if (statSync(path).isDirectory()) {
    const faces = [];
    for (const f of readdirSync(path).filter((x) => SFNT.test(x)).sort()) {
      const w = weightOf(readFileSync(join(path, f)));
      if (!w) throw new Error(`E2E_FONT="${v}": ${f} has no OS/2 table to tell its weight`);
      if (w.italic) continue;
      if (faces.some((x) => x.weight === String(w.weight))) throw new Error(`E2E_FONT="${v}": two files of the weight ${w.weight}`);
      faces.push({ path: join(path, f), weight: String(w.weight) });
    }
    if (!faces.length) throw new Error(`E2E_FONT="${v}": the folder has no upright .ttf or .otf file`);
    return { name: basename(path), faces, where: path };
  }
  if (!FONT_FILE.test(path)) throw new Error(`bad E2E_FONT="${v}": expected none, the path of a font file (.ttf, .otf, .woff, .woff2) or of a folder of them`);
  return { name: basename(path), faces: [{ path, weight: '1 1000' }], where: path };
}

/** The line a run prints about its font: "font: none (system)", "font: dejavu (/…/dejavu)". */
export const fontLine = (font) => `font: ${font.name} (${font.where})`;

const TYPES = { ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2' };
/** The style that draws every text of the page with the font (empty for "none"). */
export function fontStyle(font) {
  if (!font.faces.length) return '';
  const faces = font.faces.map(({ path, weight }) => {
    const type = TYPES[extname(path).slice(1).toLowerCase()];
    return `@font-face{font-family:"E2E font";font-weight:${weight};src:url(data:${type};base64,${readFileSync(path).toString('base64')})}`;
  }).join('');
  return `${faces}*,*::before,*::after{font-family:"E2E font"!important}#fps,#tuneText,.pcode textarea{font-family:monospace!important}`;
}

/** Puts the font of the run into every page of a Playwright context (nothing for "none"). */
export async function useFont(context, font) {
  const css = fontStyle(font);
  if (!css) return;
  await context.addInitScript((css) => {
    const put = () => { const s = document.createElement('style'); s.id = 'e2e-font'; s.textContent = css; (document.head || document.documentElement).append(s); };
    if (document.documentElement) put(); else document.addEventListener('readystatechange', put, { once: true });
  }, css);
}
