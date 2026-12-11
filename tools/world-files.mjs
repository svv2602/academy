// Which part of the build a file belongs to (docs/15-tech.md, TECH-09; decision Q14): the size budget is counted per part.
// The core and the first world lie as they always did (models/<pack>/, voice/<clip>.mp3) and are one group: they are
// what the installation caches. Every next world keeps its files in folders of its own - models/<id>/, voice/<id>/,
// story/<id>/, and its code, code/<id>/ (its chunk: loaded as she enters it, src/worlds/index.ts) - and is a group of its own. The bank of the old game's clips (bank/) is a third kind: outside the limits; the English clips (en/) a fourth, with a
// limit of their own; Pip's model (models/pip/) a fifth, lazy too, with a limit of its own.
// Pure functions of the path, no disk: tools/dist-size.mjs walks the build and asks these.

/** The group of everything that is neither the bank nor a next world's: the core together with the first world. */
export const CORE = 'core';
/** The group of the bank: loaded when a clip is first played, not part of any world. */
export const BANK = 'bank';
/** The group of the English clips (en/, Season 2, src/core/voice-en.ts): a lazy bank of their own, as the bank. */
export const EN = 'en';
/**
 * The group of Pip's model (models/pip/, Season 2, src/game/pip-load.ts): not part of the first load (decision of
 * 2026-11-28) - the game brings it in the background once the first world is finished, into a cache of its own.
 */
export const PIP = 'pip';
/** The group of the new heroine's model (models/hero-new/), out of the first load while she is behind ?hero=new. */
export const HERO_NEW = 'hero-new';
/** The group of her season's wear (models/hero-season/: coats, hats, boots), a lazy folder of its own beside hers. */
export const HERO_SEASON = 'hero-season';
/**
 * The group of the pictures (art/: the funny word problems' pictures, the book's): a lazy bank of pictures, as the bank of
 * clips - out of the first load, fetched when first shown, kept in a cache of its own (src/core/art.ts), a limit of its own.
 */
export const ART = 'art';
/** The name of a next world's group. */
export const worldGroup = (id) => `world:${id}`;
/** The folders of the build a next world keeps a folder of its own in. */
export const WORLD_FOLDERS = ['models', 'voice', 'story', 'code'];
/**
 * The packs: pieces of the game that are no world and no part of the first load either (LEARN-33: the logic tasks).
 * A pack keeps its files in folders of its own, as a next world does - code/<id>/ (the chunk of its entry module, named
 * here) and voice/<id>/ - so it is out of the service worker's list. But a pack is no world: the build lists its files
 * in a list of its own (packs.json, tools/vite-worlds.mjs PACKS_LIST) and the game keeps them in a cache of its own
 * ("packs"), so the list and the cache of the worlds hold the worlds alone and nothing that reads them (the arches of
 * the hub, the checks of tools/worlds.mjs) has to tell a pack from a world. The download is the worlds' own code
 * (src/core/worldcache.ts, src/game/pack-load.ts). A pack has limits of its own (tools/dist-size.mjs), and no id of a
 * pack may be the id of a world (tools/vite-worlds.test.mjs).
 */
export const PACKS = { logic: 'src/logic/index.ts', seasons: 'src/seasons/index.ts' };
export const PACK_IDS = Object.keys(PACKS);

/** A recorded clip of the voice (of the core, the first world or a next one); only the folder voice/ is the voice. */
export const isVoice = (path) => path.startsWith('voice/');
/** A clip of the bank; only the folder bank/ is the bank. */
export const isBank = (path) => path.startsWith('bank/');
/** An English clip; only the folder en/ is the English bank. */
export const isEn = (path) => path.startsWith('en/');
/** A picture of the bank of pictures; only the folder art/ is that bank. */
export const isArt = (path) => path.startsWith('art/');
/** A file of Pip's model: the folder models/pip/ (his .glb and its tex/). */
export const isPip = (path) => path.startsWith('models/pip/');
/**
 * A file of the new heroine's model (src/game/hero.ts, ?hero=new): the folder models/hero-new/ (her .glb and its tex/).
 * Out of the first load and never precached while she is only behind the flag (the lead, 2026-12-11).
 */
export const isHeroNew = (path) => path.startsWith('models/hero-new/');
/**
 * A file of the new heroine's season wear (src/game/hero-season.ts): the folder models/hero-season/. Its own folder and
 * limit, not hers (the lead, 2026-12-11: "Держи hero-season в своей папке со своим пределом 1,3 / 1,5 МБ").
 */
export const isHeroSeason = (path) => path.startsWith('models/hero-season/');
/**
 * A file of Pip's grandpa and his airship in Pip's folder (Season 2, step 3, WORLD-28; the lead's decision of 2026-12-02:
 * one lazy folder, one revision and cache): grandpa.glb, its texture tex/grandpa.webp, airship.glb. `path` relative to
 * the build (models/pip/...) or to public/models (pip/...).
 */
export const isGrandpa = (path) => /(^|\/)pip\/(grandpa\.glb|airship\.glb|tex\/grandpa\.webp)$/.test(path);

/**
 * The id of the next world the file `path` (relative to the build, with `/`) belongs to, or null: a file is a world's
 * when it lies inside models/<id>/, voice/<id>/, story/<id>/ or code/<id>/ and `<id>` is one of `worlds`. A file merely
 * named after a world (models/<id>.glb, assets/<id>-x.js) is not.
 */
export function worldOf(path, worlds = []) {
  const [folder, id, inside] = path.split('/');
  return inside !== undefined && WORLD_FOLDERS.includes(folder) && worlds.includes(id) ? id : null;
}

/** The group of a file of the build: BANK, EN, ART, PIP, HERO_NEW, HERO_SEASON, `world:<id>` for a file of one of the next `worlds`, CORE for the rest. */
export function groupOf(path, worlds = []) {
  if (isBank(path)) return BANK;
  if (isEn(path)) return EN;
  if (isArt(path)) return ART;
  if (isPip(path)) return PIP;
  if (isHeroNew(path)) return HERO_NEW;
  if (isHeroSeason(path)) return HERO_SEASON;
  const id = worldOf(path, worlds);
  return id === null ? CORE : worldGroup(id);
}
