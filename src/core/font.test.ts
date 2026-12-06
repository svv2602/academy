// The game's own font (customer 2026-12-02: Nunito; the eight signs it lacks from Noto - public/fonts/, tools/font.py,
// src/style.css): every sign the game writes on the screen is in one of its three files. A sign in none of them would
// go to the font of the device without a word - another width on every machine, the very thing the font is for.
// Emoji are left to the emoji font of the device, as before. A new sign outside Nunito is a question to the customer
// first (his word of 2026-12-02 named these eight).
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { brotliDecompressSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { CANVAS_SIGNS } from './canvas-text';

const root = join(__dirname, '..', '..');
const FONTS = join(root, 'public', 'fonts');

// ---- the signs of a WOFF2 file: its cmap table, read from the brotli stream after the table directory ----
const KNOWN = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ',
  'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC',
  'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat',
  'fmtx', 'fvar', 'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill'];

export function signsOf(file: Buffer): Set<number> {
  if (file.toString('latin1', 0, 4) !== 'wOF2') throw new Error('not a WOFF2 file');
  const tables = file.readUInt16BE(12), packed = file.readUInt32BE(20);
  let at = 48;
  const base128 = () => { let v = 0; for (let i = 0; i < 5; i++) { const b = file[at++]; v = v * 128 + (b & 0x7f); if (!(b & 0x80)) return v; } throw new Error('bad UIntBase128'); };
  const dir: { tag: string; length: number }[] = [];
  for (let i = 0; i < tables; i++) {
    const flags = file[at++];
    let tag = KNOWN[flags & 0x3f];
    if ((flags & 0x3f) === 0x3f) { tag = file.toString('latin1', at, at + 4); at += 4; }
    const orig = base128(), version = (flags >> 6) & 3;
    const transformed = tag === 'glyf' || tag === 'loca' ? version === 0 : version !== 0;
    dir.push({ tag, length: transformed ? base128() : orig });
  }
  const data = brotliDecompressSync(file.subarray(at, at + packed));
  let off = 0;
  for (const t of dir) {
    if (t.tag === 'cmap') return cmapOf(data.subarray(off, off + t.length));
    off += t.length;
  }
  throw new Error('no cmap table');
}

function cmapOf(c: Buffer): Set<number> {
  const out = new Set<number>(), n = c.readUInt16BE(2);
  for (let i = 0; i < n; i++) {
    const rec = 4 + i * 8, platform = c.readUInt16BE(rec), encoding = c.readUInt16BE(rec + 2), t = c.readUInt32BE(rec + 4);
    if (!(platform === 0 || (platform === 3 && (encoding === 1 || encoding === 10)))) continue;
    const format = c.readUInt16BE(t);
    if (format === 4) {
      const segs = c.readUInt16BE(t + 6) / 2, ends = t + 14, starts = ends + segs * 2 + 2, deltas = starts + segs * 2, ranges = deltas + segs * 2;
      for (let s = 0; s < segs; s++) {
        const end = c.readUInt16BE(ends + s * 2), start = c.readUInt16BE(starts + s * 2), delta = c.readInt16BE(deltas + s * 2), ro = c.readUInt16BE(ranges + s * 2);
        for (let u = start; u <= end && u !== 0xffff; u++) {
          const gid = ro === 0 ? (u + delta) & 0xffff : c.readUInt16BE(ranges + s * 2 + ro + (u - start) * 2);
          if (gid !== 0) out.add(u);
        }
      }
    } else if (format === 12) {
      const groups = c.readUInt32BE(t + 12);
      for (let g = 0; g < groups; g++) {
        const r = t + 16 + g * 12, start = c.readUInt32BE(r), end = c.readUInt32BE(r + 4);
        for (let u = start; u <= end; u++) out.add(u);
      }
    }
  }
  return out;
}

// ---- the signs the game writes: every text of its code, its style sheets and its page ----
const files = (dir: string, re: RegExp): string[] => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? files(p, re) : re.test(f) && !/\.test\.ts$/.test(f) ? [p] : [];
});
// One pass over the code: the strings it writes ('…', "…", `…`), and its comments (/* … */, // …) left out - a comment
// is never on the screen, a // or a /* inside a string is part of it.
export function literals(text: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < text.length;) {
    const c = text[i], d = text[i + 1];
    if (c === '/' && d === '/') { const e = text.indexOf('\n', i); i = e < 0 ? text.length : e; continue; }
    if (c === '/' && d === '*') { const e = text.indexOf('*/', i + 2); i = e < 0 ? text.length : e + 2; continue; }
    if (c === "'" || c === '"' || c === '`') {
      let j = i + 1;
      while (j < text.length && text[j] !== c && (c === '`' || text[j] !== '\n')) j += text[j] === '\\' ? 2 : 1;
      out.push(text.slice(i, j + 1)); i = j + 1; continue;
    }
    i++;
  }
  return out;
}
// the same for a style sheet: its comments left out
const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, ' ');
const quoted = literals;

function written(): Map<string, string> {
  const at = new Map<string, string>();
  const note = (s: string, where: string) => { for (const ch of s) if (!at.has(ch)) at.set(ch, where); };
  for (const f of files(join(root, 'src'), /\.ts$/)) for (const s of quoted(readFileSync(f, 'utf8'))) note(s, f.slice(root.length + 1));
  for (const f of files(join(root, 'src'), /\.css$/)) {
    for (const m of code(readFileSync(f, 'utf8')).matchAll(/content:\s*(['"])(.*?)\1/g)) note(m[2], f.slice(root.length + 1));
  }
  const html = readFileSync(join(root, 'index.html'), 'utf8').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->|<[^>]+>/g, ' ');
  note(html, 'index.html');
  return at;
}

// What the emoji font of the device draws: pictographs and what joins, tints or frames them.
const emoji = (u: number, ch: string) => /\p{Extended_Pictographic}/u.test(ch) || u === 0xfe0f || u === 0xfe0e || u === 0x200d
  || u === 0x20e3 || (u >= 0x1f3fb && u <= 0x1f3ff) || (u >= 0x1f1e6 && u <= 0x1f1ff) || (u >= 0xe0020 && u <= 0xe007f);

describe('the game\'s own font', () => {
  const text = signsOf(readFileSync(join(FONTS, 'nunito.woff2')));
  const signs = new Set([...signsOf(readFileSync(join(FONTS, 'symbols-math.woff2'))), ...signsOf(readFileSync(join(FONTS, 'symbols-2.woff2')))]);

  it('holds every sign the game writes on the screen (emoji aside)', () => {
    const missing = [...written()].filter(([ch]) => { const u = ch.codePointAt(0)!; return u >= 0x20 && !emoji(u, ch) && !text.has(u) && !signs.has(u); })
      .map(([ch, f]) => `U+${ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')} "${ch}" (${f})`);
    expect(missing).toEqual([]);
  });

  it('reads the strings of code with its comments left out, a // or a /* inside a string kept', () => {
    expect(literals("const a = 'x // ✓'; // '⌘'\n/* \"⌘\" */ const b = \"/* ✓ */\"; const c = `a ${'b'} ✓`;"))
      .toEqual(["'x // ✓'", '"/* ✓ */"', "`a ${'b'} ✓`"]);
    expect(literals("const s = 'it\\'s ✓';")).toEqual(["'it\\'s ✓'"]);
  });

  it('holds in Nunito itself every sign a canvas of the world draws (src/core/canvas-text.ts: no unicode-range there)', () => {
    expect([...CANVAS_SIGNS].filter((ch) => !text.has(ch.codePointAt(0)!))).toEqual([]);
  });

  it('has the Ukrainian and Russian alphabets, Latin and the digits whole in Nunito', () => {
    const want = 'АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯабвгґдеєжзиіїйклмнопрстуфхцчшщьюяЁёЫыЭэЪъ’ʼ«»—–…№'
      + 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    expect([...want].filter((ch) => !text.has(ch.codePointAt(0)!))).toEqual([]);
  });

  // the eight signs of 2026-12-02, and ⌫ ✓ of the panel of digits (LEARN-29; the plan of Season 3, the customer's «2 - ок» of 2026-12-06)
  it('takes from Noto only the signs the customer named, each in its own file, none of them in Nunito', () => {
    expect([...signs].map((u) => String.fromCodePoint(u)).sort().join('')).toBe([...'✕↻▲●▼○→⇄⌫✓'].sort().join(''));
    expect([...signs].filter((u) => text.has(u))).toEqual([]);
  });

  it('declares in src/style.css the three files as one family, the signs by their unicode-range', () => {
    const css = readFileSync(join(root, 'src', 'style.css'), 'utf8');
    const faces = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => m[1]);
    expect(faces.map((f) => /font-family:\s*"Nunito"/.test(f))).toEqual([true, true, true]);
    expect(faces.map((f) => /url\("\/fonts\/([\w-]+\.woff2)"\)/.exec(f)?.[1])).toEqual(['nunito.woff2', 'symbols-math.woff2', 'symbols-2.woff2']);
    const ranges = faces.slice(1).map((f) => [.../U\+([0-9A-F]+)/g[Symbol.matchAll](/unicode-range:([^;]*)/.exec(f)?.[1] ?? '')].map((m) => parseInt(m[1], 16)));
    expect(ranges.flat().sort((a, b) => a - b)).toEqual([...signs].sort((a, b) => a - b));
    expect(faces.every((f) => /font-display:\s*block/.test(f))).toBe(true);
    // one set of descriptors for all three: the faces of a family join into one only when they are equal
    expect(faces.map((f) => /font-weight:\s*([^;]+);/.exec(f)?.[1])).toEqual(['200 1000', '200 1000', '200 1000']);
  });

  it('is the font of every rule: no style sheet or inline style names another family', () => {
    const other = [...files(join(root, 'src'), /\.(css|ts)$/)].flatMap((f) => {
      const src = readFileSync(f, 'utf8');
      const t = (f.endsWith('.css') ? code(src) : literals(src).join('\n')).replace(/@font-face\s*\{[^}]*\}/g, '').replace(/--font:[^;]*;/g, '');
      return /font(-family)?\s*:[^;'"`{}]*\b(system-ui|sans-serif|serif|Comic Sans|Trebuchet|Baloo)\b/.test(t) ? [f.slice(root.length + 1)] : [];
    });
    expect(other).toEqual([]);
  });
});
