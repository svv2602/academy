// The addresses of the clips of the lazy bank public/en/ (the English clips, Season 2, src/core/voice-en.ts). It is not
// part of the first load: a clip is fetched when first played and the service worker keeps it in a cache of its own
// ("en"; vite.config.ts runtimeCaching), CacheFirst - it never asks the network again for an address it keeps. (The bank
// of the old game's examples, public/bank/, went with the conditions read on the panel, 2026-12-11.)
//
// So a clip recorded anew under its old name (Pip's step 3 in Zephyr over the book's clips, 2026-12-05) would never
// reach a phone that had played the old one. The address carries the revision of the clip's bytes instead:
// <folder>/<name>.mp3?h=<revision>. The build tells the page the revisions (`__EN_REV__` of vite.config.ts); a clip
// with other bytes has another address, which the cache does not hold - it is fetched once and kept under it. Without
// network the page plays the clip kept under an earlier address of the same file (src/core/clip-address.ts
// `keptAddress`), else silence, as before. tools/clip-revisions.test.mjs holds it.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** The lazy banks of clips: the folder of the build (and of public/) - the cache of the service worker has its name. */
export const CLIP_BANKS = ['en'];
/** Hex digits of the SHA-256 of a clip's bytes in its address: one bank holds a few hundred clips, each changes rarely. */
export const REV_LENGTH = 8;

/** { <name>: <revision> } of every clip (`<name>.mp3`) of the folder `dir`, by name; {} when there is no such folder. */
export const clipRevisions = (dir) => fileRevisions(dir, '.mp3');

/** { <name>: <revision> } of every file `<name><ext>` of the folder `dir`, by name; {} when there is no such folder. */
export function fileRevisions(dir, ext) {
  if (!existsSync(dir)) return {};
  return Object.fromEntries(readdirSync(dir).filter((f) => f.endsWith(ext)).sort()
    .map((f) => [f.slice(0, -ext.length), createHash('sha256').update(readFileSync(join(dir, f))).digest('hex').slice(0, REV_LENGTH)]));
}

/**
 * The bank of pictures (public/art/, src/core/art.ts): kept the same way, CacheFirst by address, so a picture made anew
 * under its old name comes at another address too: art/<name>.webp?h=<revision>.
 */
export const ART_BANK = 'art';
export const artRevisions = (dir) => fileRevisions(dir, '.webp');
/** The service worker's route into the cache of the pictures: a picture's address with its revision, or a plain one. */
/**
 * The pictures of the bank that are a next world's own files (src/game/reserve-cards.ts: the cards of «Заповідник»):
 * worlds-data/<id>/story/<id>/card-*.webp of each world `next` of the build, named `<id>:<file>` (`reserve:card-bear`).
 * Their addresses carry no revision - the world's route keeps them by their plain address (src/core/art.ts `artUrl`);
 * the revision here only says the build has them.
 */
export function worldArtRevisions(next, root = '.') {
  const out = {};
  for (const id of next) {
    for (const [name, rev] of Object.entries(fileRevisions(join(root, 'worlds-data', id, 'story', id), '.webp')))
      if (name.startsWith('card-')) out[`${id}:${name}`] = rev;
  }
  return out;
}
export const artRoute = () => new RegExp(`/${ART_BANK}/[^/?]+\\.webp(?:\\?h=[0-9a-f]{${REV_LENGTH}})?$`);

/** The service worker's route into the cache of the bank `folder`: a clip's address with its revision, or a plain one. */
export const clipRoute = (folder) => new RegExp(`/${folder}/[^/?]+\\.mp3(?:\\?h=[0-9a-f]{${REV_LENGTH}})?$`);
