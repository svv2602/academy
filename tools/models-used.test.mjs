// Runs in `npm test`. public/models must hold exactly the files listed in tools/models-used.json — the files the game
// page really requested during the two walkthroughs of `npm run e2e` (which writes and checks that list).
// A file nobody requests would still be downloaded into the offline cache of every phone, so it fails here.
// public/models is written by `npm run assets` from models-src/ (compressed .glb plus tex/*.webp, see tools/assets.mjs
// and tools/assets.test.mjs), so a model is added or retired through its source, never by editing public/models.
// Plain .mjs on purpose: the project has no @types/node and tsconfig.json type-checks everything under src/.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HOW = 'If the game really loads it: npm run e2e -- --update-models (rewrites tools/models-used.json from a full walkthrough). '
  + 'If it does not: move its source from models-src/ to models-unused/ under the same relative path and run npm run assets.';

const onDisk = readdirSync(join(root, 'public/models'), { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile())
  .map((e) => join(e.parentPath, e.name).slice(join(root, 'public').length + 1).split('\\').join('/'))
  .sort();
const listed = JSON.parse(readFileSync(join(root, 'tools/models-used.json'), 'utf8'));
// The new heroine (public/models/hero-new/, src/game/hero.ts heroNew) is loaded only behind ?hero=new: the walkthroughs
// play the old one, so her folder is not in their list; the walkthrough with E2E_HERO=new requests it. Only her model
// and its texture may lie there.
// her model, its texture and the pictures of the shop's tiles of her dresses and hairdos (tools/hero/icons.py)
const ICONS = ['cut-blue', 'cut-lavender', 'cut-mint', 'cut-own', 'cut-peach', 'cut-pink', 'cut-vyshyvanka', 'cut-yellow',
  'hair-bob-daisy', 'hair-braids', 'hair-buns', 'hair-chestnut-bob', 'hair-curls', 'hair-own', 'hair-ponytail'];
const HERO_NEW = ['models/hero-new/child.glb', ...ICONS.map((id) => `models/hero-new/icons/${id}.webp`), 'models/hero-new/tex/T_HeroNew_BaseColor.webp'];
const heroNew = (p) => p.startsWith('models/hero-new/');
// her season wear (public/models/hero-season/, tools/hero/season.py), behind the same flag: one model, its atlas and
// the pictures of its tiles in the shop (tools/hero/icons.py)
const SEASON_IDS = ['boots', 'hat', 'jacket', 'mittens', 'raincoat', 'scarf', 'umbrella', 'wellies'];
const HERO_SEASON = [...SEASON_IDS.map((id) => `models/hero-season/icons/season-${id}.webp`), 'models/hero-season/season.glb', 'models/hero-season/tex/T_HeroSeason_BaseColor.webp'];
const heroSeason = (p) => p.startsWith('models/hero-season/');

describe('tools/models-used.json', () => {
  it('is a non-empty list of paths under models/', () => {
    expect(Array.isArray(listed) && listed.length > 0, 'tools/models-used.json must be a non-empty JSON array').toBe(true);
    const bad = listed.filter((p) => typeof p !== 'string' || !p.startsWith('models/'));
    expect(bad, `entries that are not "models/…" paths: ${JSON.stringify(bad)}`).toEqual([]);
  });

  it('is sorted and has no duplicates', () => {
    const dup = listed.filter((p, i) => listed.indexOf(p) !== i);
    expect(dup, `duplicate entries: ${dup.join(', ')}. Run: npm run e2e -- --update-models`).toEqual([]);
    expect(listed, 'the list is not sorted. Run: npm run e2e -- --update-models').toEqual([...listed].sort());
  });

  it('lists every file in public/models (no unused model is shipped)', () => {
    const known = new Set(listed);
    const unlisted = onDisk.filter((p) => !known.has(p) && !heroNew(p) && !heroSeason(p));
    expect(unlisted, `${unlisted.length} file(s) in public/ that no walkthrough requested: ${unlisted.join(', ')}. ${HOW}`).toEqual([]);
  });

  it('the new heroine\'s folder holds her model, its texture and her tiles\' pictures only (loaded behind ?hero=new)', () => {
    expect(onDisk.filter(heroNew)).toEqual(HERO_NEW);
    expect(listed.filter(heroNew), 'the walkthroughs play the old heroine: her folder is not in the list').toEqual([]);
    expect(onDisk.filter(heroSeason)).toEqual(HERO_SEASON);
    expect(listed.filter(heroSeason), 'nor her season wear').toEqual([]);
  });

  it('lists only files that exist in public/models', () => {
    const have = new Set(onDisk);
    const missing = listed.filter((p) => !have.has(p));
    expect(missing, `${missing.length} listed file(s) missing from public/: ${missing.join(', ')}. `
      + 'Rebuild it from models-src/ (npm run assets), or run: npm run e2e -- --update-models').toEqual([]);
  });
});
