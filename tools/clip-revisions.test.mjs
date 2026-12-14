// The revision in the address of a clip of a lazy bank (tools/clip-revisions.mjs, src/core/clip-address.ts): the service
// worker keeps the clips of en/ and bank/ CacheFirst by their addresses, so a clip recorded anew under its old name must
// come at another address, or a phone that played the old one keeps it for ever (found 2026-12-05, Pip's step 3 recorded
// over the book's clips). The address the game asks for carries the revision of the clip's bytes: other bytes, another
// address - whatever changed the file.
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ART_BANK, CLIP_BANKS, REV_LENGTH, artRevisions, artRoute, clipRevisions, clipRoute, worldArtRevisions } from './clip-revisions.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const own = (bytes) => createHash('sha256').update(bytes).digest('hex').slice(0, REV_LENGTH);
const clipsOf = (folder) => readdirSync(join(root, 'public', folder)).filter((f) => f.endsWith('.mp3')).sort().map((f) => f.slice(0, -4));
const bytesOf = (folder, name) => readFileSync(join(root, 'public', folder, `${name}.mp3`));

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

/** The game's own code of the bank of English clips, with the revisions the build gives it (vite.config.ts `define`). */
async function game() {
  vi.stubGlobal('__EN_REV__', clipRevisions(join(root, 'public/en')));
  vi.stubGlobal('window', { caches: {} });
  vi.stubGlobal('location', { href: 'https://game.test/academy/' });
  vi.stubGlobal('navigator', { onLine: true });
  const en = await import('../src/core/voice-en.ts');
  return { en: en.enClipUrl };
}

describe('the address of a clip of a lazy bank carries the revision of its bytes', () => {
  it('the bank is the folder the service worker keeps lazily: public/en, with clips; public/bank is gone (2026-12-11)', () => {
    expect(CLIP_BANKS).toEqual(['en']);
    expect(existsSync(join(root, 'public/bank'))).toBe(false);
    for (const folder of CLIP_BANKS) expect(clipsOf(folder).length, folder).toBeGreaterThan(100);
  });

  it('every clip of it: its revision is the first 8 hex of the SHA-256 of its bytes', () => {
    for (const folder of CLIP_BANKS) {
      const revisions = clipRevisions(join(root, 'public', folder));
      expect(Object.keys(revisions), folder).toEqual(clipsOf(folder));
      for (const name of clipsOf(folder)) expect(revisions[name], `${folder}/${name}`).toBe(own(bytesOf(folder, name)));
    }
    expect(clipRevisions(join(root, 'public/no-such-bank'))).toEqual({});
  });

  it('the game asks for every clip at <folder>/<name>.mp3?h=<the revision of its bytes>', async () => {
    const url = await game();
    for (const name of clipsOf('en')) expect(url.en(name)).toMatch(new RegExp(`/en/${name}\\.mp3\\?h=${own(bytesOf('en', name))}$`));
  });

  it('a clip made anew under its old name - one byte other - is asked for at another address', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'academy-clip-rev-'));
    try {
      for (const [folder, name] of [['en', 'pip_grandpa']]) {
        const bytes = Buffer.from(bytesOf(folder, name));
        writeFileSync(join(dir, `${name}.mp3`), bytes);
        const before = clipRevisions(dir)[name];
        bytes[bytes.length - 1] ^= 1;
        writeFileSync(join(dir, `${name}.mp3`), bytes);
        const after = clipRevisions(dir)[name];
        expect(after, `${folder}/${name}`).not.toBe(before);
        const { clipAddress } = await import('../src/core/clip-address.ts');
        const at = (rev) => clipAddress(`./${folder}/`, name, { [name]: rev }, 'https://game.test/academy/');
        expect(at(after)).not.toBe(at(before));
      }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it('the service worker routes a clip\'s address with its revision, and a plain one an older build asked for, into the bank\'s cache', () => {
    for (const folder of CLIP_BANKS) {
      const route = clipRoute(folder);
      for (const ok of [`https://x.io/academy/${folder}/a_b_1.mp3?h=0123abcd`, `https://x.io/academy/${folder}/a_b_1.mp3`]) expect(route.test(ok), ok).toBe(true);
      for (const no of [`https://x.io/academy/${folder}/a.mp3?h=0123`, `https://x.io/academy/${folder}/a.mp3?v=1`, `https://x.io/academy/${folder}/a/b.mp3`,
        `https://x.io/academy/${folder}/a.mp3?h=0123abcd&x=1`, `https://x.io/academy/${folder === 'en' ? 'bank' : 'en'}/a.mp3?h=0123abcd`]) expect(route.test(no), no).toBe(false);
    }
  });

  it('vite.config.ts gives the page the revisions of these very folders and routes its cache by them', () => {
    const config = readFileSync(join(root, 'vite.config.ts'), 'utf8');
    expect(config).toMatch(/^ {2}const enRev = clipRevisions\('public\/en'\);$/m);
    expect(config).not.toContain('bankRev');
    expect(config).toContain('__EN_REV__: JSON.stringify(enRev), __ART_REV__: JSON.stringify(artRev) }');
    for (const folder of CLIP_BANKS) {
      expect(config).toMatch(new RegExp(`urlPattern: clipRoute\\('${folder}'\\), handler: 'CacheFirst',\\s+options: \\{ cacheName: '${folder}',`));
    }
    // the plain routes of before are gone: an address with ?h= would pass them by, to the network, and never be kept
    expect(config).not.toMatch(/\\\/(en|bank)\\\/\[\^\/\]\+\\\.mp3\$/);
  });
});

describe('the pictures (art/, src/core/art.ts) are kept the same way: the address carries the revision of the bytes', () => {
  const pictures = () => readdirSync(join(root, 'public', ART_BANK)).filter((f) => f.endsWith('.webp')).sort().map((f) => f.slice(0, -5));
  it('every picture of public/art: its revision is the first 8 hex of the SHA-256 of its bytes', () => {
    const revisions = artRevisions(join(root, 'public', ART_BANK));
    expect(pictures().length).toBeGreaterThan(0);
    expect(Object.keys(revisions)).toEqual(pictures());
    for (const name of pictures()) expect(revisions[name], name).toBe(own(readFileSync(join(root, 'public', ART_BANK, `${name}.webp`))));
  });
  it('the service worker\'s route takes a picture at its address with or without a revision, nothing else', () => {
    const route = artRoute();
    expect(route.test('https://game.test/academy/art/cat_sleep.webp?h=0123abcd')).toBe(true);
    expect(route.test('https://game.test/academy/art/cat_sleep.webp')).toBe(true);
    expect(route.test('https://game.test/academy/art/cat_sleep.webp?h=xyz')).toBe(false);
    expect(route.test('https://game.test/academy/looks/fairy.webp')).toBe(false);
    expect(route.test('https://game.test/academy/art/a/b.webp')).toBe(false);
  });
  it('a next world\'s cards (src/game/reserve-cards.ts) are in the list as <world>:card-*, only of the worlds of the build', () => {
    const r = worldArtRevisions(['reserve'], root);
    const files = readdirSync(join(root, 'worlds-data/reserve/story/reserve')).filter((f) => f.startsWith('card-') && f.endsWith('.webp'));
    expect(files.length).toBe(24);
    expect(Object.keys(r).sort()).toEqual(files.map((f) => `reserve:${f.slice(0, -5)}`).sort());
    for (const f of files) expect(r[`reserve:${f.slice(0, -5)}`]).toBe(own(readFileSync(join(root, 'worlds-data/reserve/story/reserve', f))));
    expect(worldArtRevisions([], root)).toEqual({});
    expect(worldArtRevisions(['sea', 'nowhere'], root)).toEqual({});
  });
  it('vite.config.ts gives the page their revisions, keeps them out of the installation and routes them into the cache "art"', () => {
    const config = readFileSync(join(root, 'vite.config.ts'), 'utf8');
    expect(config).toMatch(/^ {2}const artRev = \{ \.\.\.artRevisions\('public\/art'\), \.\.\.worldArtRevisions\(next\) \};$/m);
    expect(config).toMatch(/globIgnores: \[[^\]]*`\$\{ART_BANK\}\/\*\*`/);
    expect(config).toMatch(/urlPattern: artRoute\(\), handler: 'CacheFirst',\s+options: \{ cacheName: ART_BANK,/);
  });
});
