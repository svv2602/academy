// Runs in `npm test`: the size budget of the build (tools/dist-size.mjs), checked on prepared folders.
// The real dist/ is measured by `npm run e2e` (step "dist size") after every build it plays.
import { existsSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { MAX_ART, MAX_ART_FILE, MAX_DIST, MAX_DIST_FILE, MAX_EN, MAX_GRANDPA, MAX_HERO_NEW_FILE, MAX_HERO_SEASON, MAX_HERO_SEASON_FILE, MAX_PACK, MAX_PACK_VOICE, MAX_PIP, MAX_SEASONS_VOICE, MAX_VOICE, MAX_WORLD, MAX_WORLD_VOICE, checkDistSize, installedWorlds, packListProblems, sizeSummary, sourceWorlds } from './dist-size.mjs';

const dirs = [];
afterAll(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });
/** A folder with files of the given sizes: { 'assets/a.js': 1000, ... }. */
function folder(files) {
  const dir = mkdtempSync(join(tmpdir(), 'dist-size-'));
  dirs.push(dir);
  for (const [path, size] of Object.entries(files)) {
    mkdirSync(join(dir, path, '..'), { recursive: true });
    writeFileSync(join(dir, path), Buffer.alloc(size));
  }
  return dir;
}
/**
 * The same with the build's list of the packs `ids` (packs.json: every file of code/<id>/ and voice/<id>/, in the cache
 * `cache`). The list is a file of the core, as in the build: `LIST(dir)` is its size.
 */
function withPacks(files, ids, cache = 'packs') {
  const dir = folder(files);
  const of = (id) => Object.keys(files).filter((f) => f.startsWith(`code/${id}/`) || f.startsWith(`voice/${id}/`)).map((url) => ({ url, size: files[url], revision: 'x' }));
  writeFileSync(join(dir, 'packs.json'), JSON.stringify({ cache, packs: Object.fromEntries(ids.filter((id) => of(id).length).map((id) => [id, { revision: 'x', size: 0, files: of(id) }])) }));
  return dir;
}
const LIST = (dir) => statSync(join(dir, 'packs.json')).size;

describe('the size budget of the build', () => {
  it('is the one of docs/15-tech.md: 13.5 MB for the game (the customer, 2026-12-12: the new heroine in the installation), 9.2 MB for the voice, 1 MB per file', () => {
    expect([MAX_DIST, MAX_VOICE, MAX_DIST_FILE]).toEqual([13_500_000, 9_200_000, 1_000_000]);
  });

  it('counts the voice apart: clips do not use up the game\'s 13.5 MB, and the voice has its own limit', () => {
    const r = checkDistSize(folder({ 'a.glb': 900, 'voice/x.mp3': 900, 'voice/y.mp3': 900 }), 1000, 1000, 2000);
    expect(r.problems).toEqual([]);
    expect([r.total, r.voice, r.files]).toEqual([900, 1800, 3]);
    const over = checkDistSize(folder({ 'a.glb': 900, 'voice/x.mp3': 900, 'voice/y.mp3': 900, 'voice/z.mp3': 300 }), 1000, 1000, 2000);
    expect(over.problems).toEqual(['dist/voice/: 2100 bytes in 3 files, the limit is 2000']);
    // A file that only has "voice" in its name is the game's.
    expect(checkDistSize(folder({ 'assets/voice.js': 900, 'b': 200 }), 1000, 1000, 2000).problems.join()).toContain('without voice/');
  });

  it('leaves the English clips (en/, Season 2) out of the first load, with a limit of their own of 3 MB, never precached', () => {
    expect(MAX_EN).toBe(3_000_000);
    const layout = { worlds: [], first: null, maxEn: 1000 };
    const r = checkDistSize(folder({ 'a.glb': 900, 'voice/x.mp3': 900, 'en/wb_w_cat.mp3': 500, 'en/wb_p_cat.mp3': 500 }), 1000, 1000, 1000, layout);
    expect(r.problems).toEqual([]);
    expect([r.total, r.voice, r.en, r.files]).toEqual([900, 900, 1000, 4]);
    const over = checkDistSize(folder({ 'a.glb': 900, 'en/wb_w_cat.mp3': 600, 'en/wb_p_cat.mp3': 500 }), 1000, 1000, 1000, layout);
    expect(over.problems).toEqual(['the English clips (en/): 1100 bytes in 2 files, the limit is 1000']);
    const big = checkDistSize(folder({ 'a.glb': 900, 'en/wb_w_cat.mp3': 1001 }), 1000, 1000, 1000, { ...layout, maxEn: 5000 });
    expect(big.problems).toEqual(['en/wb_w_cat.mp3: 1001 bytes, the limit for one file is 1000']);
    const dir = folder({ 'a.glb': 900, 'en/wb_w_cat.mp3': 500 });
    writeFileSync(join(dir, 'sw.js'), 'define(["./workbox-1"],(function(e){e.precacheAndRoute([{url:"en/wb_w_cat.mp3",revision:"1"}])}));');
    expect(checkDistSize(dir, 2000, 1000, 1000, layout).problems).toEqual(['sw.js precaches 1 files of en/: the English clips are not part of the first load (vite.config.ts globIgnores)']);
  });

  it('leaves the pictures (art/) out of the first load: 3 MB of their own, 120 KB a picture, never precached (the lead, 2026-12-10)', () => {
    expect([MAX_ART, MAX_ART_FILE]).toEqual([3_000_000, 120_000]);
    const layout = { worlds: [], first: null, maxArt: 1000, maxArtFile: 600 };
    const r = checkDistSize(folder({ 'a.glb': 900, 'art/cat_sleep.webp': 500, 'art/job-path.webp': 500 }), 1000, 1000, 1000, layout);
    expect(r.problems).toEqual([]);
    expect([r.total, r.art, r.files]).toEqual([900, 1000, 3]);
    expect(sizeSummary(r)).toContain('the pictures: 0.00 MB');
    const over = checkDistSize(folder({ 'a.glb': 900, 'art/a.webp': 600, 'art/b.webp': 500 }), 1000, 1000, 1000, layout);
    expect(over.problems).toEqual(['the pictures (art/): 1100 bytes in 2 files, the limit is 1000']);
    const big = checkDistSize(folder({ 'a.glb': 900, 'art/a.webp': 601 }), 1000, 1000, 1000, layout);
    expect(big.problems).toEqual(['art/a.webp: 601 bytes, the limit for one picture is 600']);
    const dir = folder({ 'a.glb': 900, 'art/a.webp': 500 });
    writeFileSync(join(dir, 'sw.js'), 'define(["./workbox-1"],(function(e){e.precacheAndRoute([{url:"art/a.webp",revision:"1"}])}));');
    expect(checkDistSize(dir, 2000, 1000, 1000, layout).problems).toEqual(['sw.js precaches 1 files of art/: the pictures are not part of the first load (vite.config.ts globIgnores)']);
  });

  it('leaves Pip\'s model (models/pip/, Season 2) out of the first load, with a limit of its own of 1.1 MB, never precached', () => {
    expect(MAX_PIP).toBe(1_100_000);
    const layout = { worlds: [], first: null, maxPip: 1000 };
    // within its limit: the core does not count it, and the core's limit is not touched by it
    const r = checkDistSize(folder({ 'a.glb': 900, 'models/pip/pip.glb': 600, 'models/pip/tex/pip.webp': 400 }), 1000, 1000, 1000, layout);
    expect(r.problems).toEqual([]);
    expect([r.total, r.pip, r.files]).toEqual([900, 1000, 3]);
    // above its limit
    const over = checkDistSize(folder({ 'a.glb': 900, 'models/pip/pip.glb': 600, 'models/pip/tex/pip.webp': 401 }), 1000, 1000, 1000, layout);
    expect(over.problems).toEqual(['Pip\'s model (models/pip/): 1001 bytes in 2 files, the limit is 1000']);
    // precached by the service worker: it would be part of the installation after all
    const dir = folder({ 'a.glb': 900, 'models/pip/pip.glb': 600, 'models/pip/tex/pip.webp': 400 });
    writeFileSync(join(dir, 'sw.js'), 'define(["./workbox-1"],(function(e){e.precacheAndRoute([{url:"a.glb",revision:"1"},{url:"models/pip/pip.glb",revision:"2"},{url:"models/pip/tex/pip.webp",revision:"3"}])}));');
    expect(checkDistSize(dir, 2000, 1000, 1000, layout).problems).toEqual(['sw.js precaches 2 files of models/pip/: Pip\'s model is not part of the first load (vite.config.ts globIgnores)']);
    // the default limit is MAX_PIP
    const full = checkDistSize(folder({ 'a.glb': 900, 'models/pip/pip.glb': 1_200_000 }), 2000, 2_000_000, 1000, { worlds: [], first: null });
    expect(full.problems).toEqual([`Pip's model (models/pip/): 1200000 bytes in 1 files, the limit is ${MAX_PIP}`]);
  });

  it('lets one file of the heroine\'s folder (models/hero-new/) be up to 2.2 MB; no other file (the lead, 2026-12-11)', () => {
    expect(MAX_HERO_NEW_FILE).toBe(2_200_000);
    const layout = { worlds: [], first: null, maxHeroNewFile: 1500 };
    expect(checkDistSize(folder({ 'a.glb': 900, 'models/hero-new/child.glb': 1500 }), 3000, 1000, 1000, layout).problems).toEqual([]);
    expect(checkDistSize(folder({ 'a.glb': 900, 'models/hero-new/child.glb': 1501 }), 3000, 1000, 1000, layout).problems)
      .toEqual(['models/hero-new/child.glb: 1501 bytes, the limit for one file is 1500']);
    expect(checkDistSize(folder({ 'a.glb': 1001, 'models/hero-new/child.glb': 900 }), 3000, 1000, 1000, layout).problems)
      .toEqual(['a.glb: 1001 bytes, the limit for one file is 1000']);
  });

  it('counts the heroine\'s folder in the core and wants it precached: the game starts without network (2026-12-12)', () => {
    const layout = { worlds: [], first: null, maxHeroNewFile: 2000 };
    const r = checkDistSize(folder({ 'a.glb': 900, 'models/hero-new/child.glb': 1500 }), 2000, 1000, 1000, layout);
    expect([r.total, r.problems]).toEqual([2400, ['dist/ without voice/: 2400 bytes in 2 files, the limit is 2000']]);
    const dir = folder({ 'a.glb': 100, 'models/hero-new/child.glb': 100, 'models/hero-new/icons/cut-own.webp': 10 });
    writeFileSync(join(dir, 'sw.js'), 'define(["./workbox-1"],(function(e){e.precacheAndRoute([{url:"a.glb",revision:"1"},{url:"models/hero-new/child.glb",revision:"2"}])}));');
    expect(checkDistSize(dir, 2000, 1000, 1000, layout).problems).toEqual(['sw.js does not precache 1 files of models/hero-new/ (models/hero-new/icons/cut-own.webp): the heroine is part of the first load, without her the game does not start offline']);
    writeFileSync(join(dir, 'sw.js'), 'define(["./workbox-1"],(function(e){e.precacheAndRoute([{url:"a.glb",revision:"1"},{url:"models/hero-new/child.glb",revision:"2"},{url:"models/hero-new/icons/cut-own.webp",revision:"3"}])}));');
    expect(checkDistSize(dir, 2000, 1000, 1000, layout).problems).toEqual([]);
  });

  it('holds her season wear (models/hero-season/) to 1.3 MB a file and 1.5 MB the folder, apart from hers (the lead, 2026-12-11)', () => {
    expect([MAX_HERO_SEASON_FILE, MAX_HERO_SEASON]).toEqual([1_300_000, 1_500_000]);
    const layout = { worlds: [], first: null, maxHeroSeasonFile: 1500, maxHeroSeason: 2000, maxHeroNewFile: 2000 };
    expect(checkDistSize(folder({ 'a.glb': 900, 'models/hero-new/child.glb': 2000, 'models/hero-season/season.glb': 1500 }), 3000, 1000, 1000, layout).problems).toEqual([]);
    expect(checkDistSize(folder({ 'a.glb': 900, 'models/hero-season/season.glb': 1501 }), 1000, 1000, 1000, layout).problems)
      .toEqual(['models/hero-season/season.glb: 1501 bytes, the limit for one file is 1500']);
    expect(checkDistSize(folder({ 'a.glb': 900, 'models/hero-season/season.glb': 1500, 'models/hero-season/tex/t.webp': 501 }), 1000, 1000, 1000, layout).problems)
      .toEqual(['the new heroine\'s season wear (models/hero-season/): 2001 bytes in 2 files, the limit is 2000']);
  });

  it('holds Pip\'s grandpa and the airship in his folder to 0.6 MB of their own, and says their share apart (the lead, 2026-12-02)', () => {
    expect(MAX_GRANDPA).toBe(600_000);
    const files = { 'a.glb': 900, 'models/pip/pip.glb': 300, 'models/pip/grandpa.glb': 300, 'models/pip/tex/grandpa.webp': 100, 'models/pip/airship.glb': 100 };
    const r = checkDistSize(folder(files), 1000, 1000, 1000, { worlds: [], first: null, maxPip: 1000, maxGrandpa: 500 });
    expect(r.problems).toEqual([]);
    expect([r.pip, r.grandpa]).toEqual([800, 500]);
    expect(sizeSummary({ ...r, total: 900, voice: 0 })).toContain("Pip's folder: 0.00 MB, of it his grandpa and the airship 0.00 MB");
    const over = checkDistSize(folder({ ...files, 'models/pip/airship.glb': 101 }), 1000, 1000, 1000, { worlds: [], first: null, maxPip: 1000, maxGrandpa: 500 });
    expect(over.problems).toEqual(["Pip's grandpa and his airship (models/pip/): 501 bytes in 3 files, the limit is 500"]);
  });

  it('holds the voice of the pack of the seasons to a limit of its own, the other packs to MAX_PACK_VOICE (the lead, 2026-12-13)', () => {
    expect([MAX_SEASONS_VOICE, MAX_PACK_VOICE]).toEqual([3_200_000, 1_000_000]);
    const layout = { worlds: [], first: null, packs: ['seasons', 'logic'] };
    const clips = (id) => ({ [`voice/${id}/a.mp3`]: 900_000, [`voice/${id}/b.mp3`]: 600_000 });
    // 1.5 MB of voice: the seasons within their limit, the logic tasks over theirs
    const r = checkDistSize(withPacks({ 'assets/a.js': 900, ...clips('seasons'), ...clips('logic') }, ['seasons', 'logic']), 2000, 1_000_000, 1000, layout);
    expect(r.problems).toEqual(['the voice of the pack logic (voice/logic/): 1500000 bytes in 2 files, the limit is 1000000']);
    const over = checkDistSize(withPacks({ 'assets/a.js': 900, 'voice/seasons/a.mp3': 1_000_000, 'voice/seasons/b.mp3': 1_000_000, 'voice/seasons/c.mp3': 1_000_000, 'voice/seasons/d.mp3': 200_001 }, ['seasons']), 2000, 1_000_000, 1000, { ...layout, packs: ['seasons'] });
    expect(over.problems).toEqual(['the voice of the pack seasons (voice/seasons/): 3200001 bytes in 4 files, the limit is 3200000']);
  });

  it('leaves a pack (the logic tasks, LEARN-33) out of the first load, with limits of its own - 0.2 MB of code, 1 MB of voice - never precached', () => {
    expect([MAX_PACK, MAX_PACK_VOICE]).toEqual([200_000, 1_000_000]);
    const layout = { worlds: [], first: null, packs: ['riddles'], maxPack: 1000, maxPackVoice: 500 };
    // within its limits: neither the game nor the voice of the core counts it (the list of the packs is the core's)
    const within = withPacks({ 'assets/a.js': 900, 'voice/hi.mp3': 800, 'code/riddles/riddles-1.js': 1000, 'voice/riddles/q.mp3': 300, 'voice/riddles/h.mp3': 200 }, ['riddles']);
    const r = checkDistSize(within, 2000, 1000, 1000, layout);
    expect(r.problems).toEqual([]);
    expect([r.total, r.voice, r.packs]).toEqual([900 + LIST(within), 800, [{ id: 'riddles', total: 1000, voice: 500, files: 3 }]]);
    expect(sizeSummary(r)).toContain('the pack riddles: 0.00 MB of code and 0.00 MB of voice');
    // above each limit, named apart
    const over = checkDistSize(withPacks({ 'assets/a.js': 900, 'code/riddles/riddles-1.js': 1001, 'voice/riddles/q.mp3': 501 }, ['riddles']), 2000, 2000, 1000, layout);
    expect(over.problems).toEqual(['the pack riddles (code/riddles/): 1001 bytes in 1 files, the limit is 1000', 'the voice of the pack riddles (voice/riddles/): 501 bytes in 1 files, the limit is 500']);
    // precached by the service worker: it would be part of the installation after all
    const dir = withPacks({ 'assets/a.js': 900, 'code/riddles/riddles-1.js': 800, 'voice/riddles/q.mp3': 100 }, ['riddles']);
    writeFileSync(join(dir, 'sw.js'), 'define(["./workbox-1"],(function(e){e.precacheAndRoute([{url:"assets/a.js",revision:"1"},{url:"code/riddles/riddles-1.js",revision:"2"},{url:"voice/riddles/q.mp3",revision:"3"}])}));');
    expect(checkDistSize(dir, 2000, 1000, 1000, layout).problems).toEqual(['sw.js precaches 2 files of the pack riddles: a pack is not part of the first load (vite.config.ts globIgnores)']);
    // a build without the pack's files: nothing of it in the line of the step, no problem
    const none = checkDistSize(folder({ 'assets/a.js': 900 }), 1000, 1000, 1000, layout);
    expect([none.problems, none.packs, sizeSummary(none).includes('the pack')]).toEqual([[], [{ id: 'riddles', total: 0, voice: 0, files: 0 }], false]);
    // with no packs named, the ones the tools name: a file of code/logic/ is the pack's, not the core's
    const named = withPacks({ 'assets/a.js': 900, 'code/logic/logic-1.js': 500 }, ['logic']);
    const real = checkDistSize(named, 2000, 1000, 1000, { worlds: [], first: null });
    expect([real.problems, real.total, real.packs]).toEqual([[], 900 + LIST(named), [{ id: 'logic', total: 500, voice: 0, files: 1 }, { id: 'seasons', total: 0, voice: 0, files: 0 }, { id: 'prologue', total: 0, voice: 0, files: 0 }]]);
  });

  it('a pack is no world: the list of the worlds never names it, the list of the packs names its files exactly, in a cache of its own', () => {
    const files = { 'assets/a.js': 900, 'code/riddles/riddles-1.js': 800, 'voice/riddles/q.mp3': 100 };
    const pack = [{ id: 'riddles', files: ['code/riddles/riddles-1.js', 'voice/riddles/q.mp3'] }];
    const world = (id, urls) => ({ [id]: { revision: 'x', size: 0, files: urls.map((url) => ({ url, size: 1, revision: 'x' })) } });
    expect(packListProblems(withPacks(files, ['riddles']), pack)).toEqual([]);
    // the pack listed as a next world (as it was at first: the arches of the hub and the checks of the worlds took it for one)
    const asWorld = withPacks(files, ['riddles']);
    writeFileSync(join(asWorld, 'worlds.json'), JSON.stringify({ cache: 'worlds', worlds: { ...world('ocean', ['models/ocean/a.glb']), ...world('riddles', pack[0].files) } }));
    expect(packListProblems(asWorld, pack)).toEqual(['worlds.json lists the pack riddles among the next worlds: a pack has a list of its own (packs.json) and a cache of its own']);
    // no list of the packs at all; a file the list leaves out; a file listed that the build does not hold
    expect(packListProblems(folder(files), pack)).toEqual([
      'packs.json lists 0 file(s) of the pack riddles, the build holds 2 (not listed: code/riddles/riddles-1.js, voice/riddles/q.mp3; listed and not there: none): the game brings the pack by that list']);
    expect(packListProblems(withPacks(files, ['riddles']), [{ id: 'riddles', files: [...pack[0].files, 'voice/riddles/new.mp3'] }])).toEqual([
      'packs.json lists 2 file(s) of the pack riddles, the build holds 3 (not listed: voice/riddles/new.mp3; listed and not there: none): the game brings the pack by that list']);
    expect(packListProblems(withPacks(files, ['riddles']), [{ id: 'riddles', files: ['code/riddles/riddles-1.js'] }])).toEqual([
      'packs.json lists 2 file(s) of the pack riddles, the build holds 1 (not listed: none; listed and not there: voice/riddles/q.mp3): the game brings the pack by that list']);
    // the packs kept in the cache of the worlds: the check of that cache would find files of no world in it
    expect(packListProblems(withPacks(files, ['riddles'], 'worlds'), pack)).toEqual(['packs.json names the cache "worlds", the cache of the worlds: the packs are kept in a cache of their own']);
    // the size check says all of it too
    expect(checkDistSize(asWorld, 3000, 1000, 1000, { worlds: ['ocean'], first: null, packs: ['riddles'] }).problems).toEqual([
      'worlds.json lists the pack riddles among the next worlds: a pack has a list of its own (packs.json) and a cache of its own']);
    // a build without packs: nothing to say
    expect(packListProblems(folder({ 'assets/a.js': 900 }), [{ id: 'riddles', files: [] }])).toEqual([]);
  });

  it('has no bank of the old game any more (2026-12-11): a folder bank/ is the game\'s like any other', () => {
    const r = checkDistSize(folder({ 'a.glb': 900, 'bank/q_add_1_2.mp3': 900 }), 1000, 1000, 1000);
    expect(r.problems).toEqual(['dist/ without voice/: 1800 bytes in 2 files, the limit is 1000']);
    expect('bank' in r).toBe(false);
  });

  it('a next world has a budget of its own only while the installation does not download it: its files must not be precached (TECH-09)', () => {
    const layout = { worlds: ['ocean', 'space'], first: 'fairy' };
    const build = { 'a.glb': 900, 'models/ocean/reef.glb': 500, 'voice/ocean/hi.mp3': 300, 'story/ocean/1.webp': 100, 'models/space/s.glb': 200, 'worlds.json': 50 };
    const entries = (urls) => `define(["./workbox-1"],(function(e){e.precacheAndRoute([${urls.map((u) => `{url:"${u}",revision:"1"}`).join(',')}],{})}));`;
    // The list of the core and the first world, with the list of the worlds and code named after a world: nothing of a next world.
    const clean = folder({ ...build, 'sw.js': 0 });
    writeFileSync(join(clean, 'sw.js'), entries(['a.glb', 'worlds.json', 'assets/ocean-AbCd.js', 'models/ocean.glb', 'models/fairy/tree.glb']));
    expect(checkDistSize(clean, 2000, 1000, 1000, layout).problems).toEqual([]);
    // A file of a next world in the list - of its models, its voice or its story frames - is a problem, counted per world.
    const cached = folder({ ...build, 'sw.js': 0 });
    writeFileSync(join(cached, 'sw.js'), entries(['a.glb', 'models/ocean/reef.glb', 'voice/ocean/hi.mp3', 'story/ocean/1.webp', 'models/space/s.glb']));
    expect(checkDistSize(cached, 2000, 1000, 1000, layout).problems).toEqual([
      'sw.js precaches 3 files of the world ocean: a next world is not part of the first load (vite.config.ts globIgnores)',
      'sw.js precaches 1 files of the world space: a next world is not part of the first load (vite.config.ts globIgnores)',
    ]);
    // Without next worlds the same folders are the first load's: nothing to report.
    expect(checkDistSize(cached, 5000, 1000, 1000, { worlds: [] }).problems).toEqual([]);
  });

  it('passes a build within both limits and names its heaviest file', () => {
    const r = checkDistSize(folder({ 'index.html': 900, 'assets/index.js': 800_000, 'models/hero/a.glb': 600_000 }));
    expect(r.problems).toEqual([]);
    expect(r.total).toBe(1_400_900);
    expect(r.files).toBe(3);
    expect(r.heaviest).toEqual({ path: 'assets/index.js', size: 800_000 });
  });

  it('allows a file of exactly the limit and fails one byte above it, naming the file', () => {
    expect(checkDistSize(folder({ 'a.glb': 1000 }), 10_000, 1000).problems).toEqual([]);
    const r = checkDistSize(folder({ 'a.glb': 1000, 'models/big.glb': 1001 }), 10_000, 1000);
    expect(r.problems).toEqual(['models/big.glb: 1001 bytes, the limit for one file is 1000']);
  });

  it('fails a build above the total, even when every file is within its limit', () => {
    const r = checkDistSize(folder({ 'a': 900, 'b': 900, 'c/d': 900 }), 2000, 1000);
    expect(r.problems).toEqual(['dist/ without voice/: 2700 bytes in 3 files, the limit is 2000']);
  });

  it('fails an empty or missing folder: there is nothing to measure', () => {
    expect(checkDistSize(folder({})).problems.join()).toContain('holds no files');
    expect(checkDistSize(join(tmpdir(), 'no-such-dist-folder-at-all')).problems.join()).toContain('cannot read');
  });
});

// TECH-09 (decision Q14): the core with the first world is one group, every next world a group of its own. The next
// worlds are named by the fifth argument here; the real build takes them from src/worlds/ (`sourceWorlds`).
describe('the size budget of every world', () => {
  const two = { worlds: ['probe', 'sea'], first: 'fairy', maxWorld: 1000, maxWorldVoice: 500 };

  it('is the one of TECH-09 for a next world: 8 MB of models and story frames, 3 MB of voice', () => {
    expect([MAX_WORLD, MAX_WORLD_VOICE]).toEqual([8_000_000, 3_000_000]);
  });

  it('returns the layout: the core with the first world, and every next world with its models, frames and voice', () => {
    const r = checkDistSize(folder({
      'index.html': 100, 'assets/index.js': 300, 'models/hero/base.glb': 200, 'models/nature2/Fern.glb': 50, 'voice/intro.mp3': 70, 'voice/tap_1.mp3': 30,
      'models/probe/tree.glb': 400, 'models/probe/tex/bark.webp': 100, 'story/probe/01.webp': 250, 'voice/probe/intro.mp3': 60, 'voice/probe/bye.mp3': 20,
      'models/sea/fish.glb': 90,
    }), 1000, 1000, 1000, two);
    expect(r.problems).toEqual([]);
    expect([r.total, r.voice, r.files]).toEqual([650, 100, 12]);
    expect(r.first).toBe('fairy');
    expect(r.worlds).toEqual([{ id: 'probe', total: 750, voice: 80, files: 5 }, { id: 'sea', total: 90, voice: 0, files: 1 }]);
    expect(r.heaviest).toEqual({ path: 'models/probe/tree.glb', size: 400 });
  });

  it('lists a next world that has no files yet, and without next worlds the whole build is the first load', () => {
    const files = { 'a.glb': 300, 'models/probe/tree.glb': 400, 'voice/probe/intro.mp3': 60, 'voice/x.mp3': 10 };
    expect(checkDistSize(folder(files), 1000, 1000, 1000, two).worlds).toEqual([{ id: 'probe', total: 400, voice: 60, files: 2 }, { id: 'sea', total: 0, voice: 0, files: 0 }]);
    const none = checkDistSize(folder(files), 1000, 1000, 1000, { worlds: [] });
    expect([none.total, none.voice, none.worlds, none.first]).toEqual([700, 70, [], null]);
  });

  it('fails a next world above its limit of models and story frames together, naming the world', () => {
    // exactly the limit fits; the models and the frames are within it each and over it together
    expect(checkDistSize(folder({ 'a.glb': 900, 'models/probe/tree.glb': 600, 'story/probe/01.webp': 400 }), 1000, 1000, 1000, two).problems).toEqual([]);
    const r = checkDistSize(folder({ 'a.glb': 900, 'models/probe/tree.glb': 600, 'story/probe/01.webp': 401, 'models/sea/fish.glb': 1000 }), 1000, 1000, 1000, two);
    expect(r.problems).toEqual(['the world probe (models/probe/, story/probe/ and code/probe/): 1001 bytes in 2 files, the limit is 1000']);
    // each world against its own limit: two worlds within it are not one world above it
    const both = checkDistSize(folder({ 'models/probe/tree.glb': 700, 'models/sea/fish.glb': 700 }), 1000, 1000, 1000, two);
    expect(both.problems).toEqual([]);
    const sea = checkDistSize(folder({ 'models/probe/tree.glb': 700, 'models/sea/fish.glb': 700, 'story/sea/01.webp': 301 }), 1000, 1000, 1000, two);
    expect(sea.problems).toEqual(['the world sea (models/sea/, story/sea/ and code/sea/): 1001 bytes in 2 files, the limit is 1000']);
  });

  it('fails a next world above its limit of voice, naming the world; its voice does not use up its models', () => {
    // exactly the limit fits; the clips are not the models: 1000 of models and 500 of voice fit together
    expect(checkDistSize(folder({ 'models/probe/tree.glb': 1000, 'voice/probe/a.mp3': 300, 'voice/probe/b.mp3': 200 }), 1000, 1000, 1000, two).problems).toEqual([]);
    const r = checkDistSize(folder({ 'models/probe/tree.glb': 1000, 'voice/probe/a.mp3': 300, 'voice/probe/b.mp3': 201, 'voice/sea/a.mp3': 500 }), 1000, 1000, 1000, two);
    expect(r.problems).toEqual(['the voice of the world probe (voice/probe/): 501 bytes in 2 files, the limit is 500']);
    // both limits of one world at once: two problems
    const twice = checkDistSize(folder({ 'models/sea/fish.glb': 1000, 'story/sea/01.webp': 1, 'voice/sea/a.mp3': 501 }), 1000, 1000, 1000, two);
    expect(twice.problems).toEqual([
      'the world sea (models/sea/, story/sea/ and code/sea/): 1001 bytes in 2 files, the limit is 1000',
      'the voice of the world sea (voice/sea/): 501 bytes in 1 files, the limit is 500',
    ]);
  });

  it('fails the core with the first world above 13.5 MB without voice, naming the group; a next world does not use it up', () => {
    // 1000 of the first load and 1000 of a next world: each within its own limit
    const fits = checkDistSize(folder({ 'assets/index.js': 600, 'models/nature2/Fern.glb': 400, 'models/probe/tree.glb': 900, 'story/probe/01.webp': 100 }), 1000, 1000, 1000, two);
    expect(fits.problems).toEqual([]);
    expect([fits.total, fits.worlds[0].total]).toEqual([1000, 1000]);
    const r = checkDistSize(folder({ 'assets/index.js': 600, 'models/nature2/Fern.glb': 401, 'models/probe/tree.glb': 900, 'models/sea/fish.glb': 10 }), 1000, 1000, 1000, two);
    expect(r.problems).toEqual(['the core and the first world (dist/ without voice/ and the worlds probe, sea): 1001 bytes in 2 files, the limit is 1000']);
    // a listed world without files is not named: nothing of it was left out
    const one = checkDistSize(folder({ 'assets/index.js': 600, 'models/nature2/Fern.glb': 401, 'story/sea/01.webp': 10 }), 1000, 1000, 1000, two);
    expect(one.problems).toEqual(['the core and the first world (dist/ without voice/ and the worlds sea): 1001 bytes in 2 files, the limit is 1000']);
  });

  it('fails the core with the first world above 4 MB of voice, naming the group; the voice of the first world counts in it', () => {
    // the first world's clips lie among the shared ones, and would count from a folder of its own as well
    const fits = checkDistSize(folder({ 'a.glb': 10, 'voice/tap_1.mp3': 400, 'voice/intro.mp3': 300, 'voice/fairy/queen.mp3': 300, 'voice/probe/a.mp3': 500 }), 1000, 1000, 1000, two);
    expect(fits.problems).toEqual([]);
    expect([fits.voice, fits.worlds[0].voice]).toEqual([1000, 500]);
    const r = checkDistSize(folder({ 'a.glb': 10, 'voice/tap_1.mp3': 400, 'voice/intro.mp3': 300, 'voice/fairy/queen.mp3': 301, 'voice/probe/a.mp3': 500 }), 1000, 1000, 1000, two);
    expect(r.problems).toEqual(['the voice of the core and the first world (dist/voice/ without the worlds probe): 1001 bytes in 3 files, the limit is 1000']);
    // the first world is never a next one, even when the list of worlds names it; a world named twice is one world
    const listed = checkDistSize(folder({ 'a.glb': 10, 'voice/tap_1.mp3': 700, 'voice/fairy/queen.mp3': 301, 'models/fairy/castle.glb': 20 }), 1000, 1000, 1000, { ...two, worlds: ['fairy', 'probe', 'probe'] });
    expect(listed.problems).toEqual(['dist/voice/: 1001 bytes in 2 files, the limit is 1000']);
    expect([listed.total, listed.worlds]).toEqual([30, [{ id: 'probe', total: 0, voice: 0, files: 0 }]]);
  });

  it('words the problems of the first load as before while the build holds no files of a next world', () => {
    const r = checkDistSize(folder({ 'a': 900, 'b': 900, 'c/d': 900, 'voice/x.mp3': 600, 'voice/y.mp3': 600 }), 2000, 1000, 1000, two);
    expect(r.problems).toEqual(['dist/ without voice/: 2700 bytes in 3 files, the limit is 2000', 'dist/voice/: 1200 bytes in 2 files, the limit is 1000']);
  });

  it('holds a file of a next world to the limit for one file, ', () => {
    const r = checkDistSize(folder({ 'a.glb': 10, 'models/probe/tree.glb': 301, 'voice/probe/a.mp3': 300 }), 1000, 300, 1000, two);
    expect(r.problems).toEqual(['models/probe/tree.glb: 301 bytes, the limit for one file is 300']);
    expect([r.worlds[0]]).toEqual([{ id: 'probe', total: 301, voice: 300, files: 2 }]);
  });

  it('applies the limits of TECH-09 when none are given', () => {
    const each = (dir, n, size) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${dir}/${i}.bin`, size]));
    const layout = { worlds: ['probe'], first: 'fairy' };
    const fits = checkDistSize(folder({ 'a.glb': 10, ...each('models/probe', 5, 1_000_000), ...each('story/probe', 3, 1_000_000), ...each('voice/probe', 3, 1_000_000) }), undefined, undefined, undefined, layout);
    expect(fits.problems).toEqual([]);
    expect(fits.worlds).toEqual([{ id: 'probe', total: 8_000_000, voice: 3_000_000, files: 11 }]);
    writeFileSync(join(dirs.at(-1), 'story/probe/last.bin'), Buffer.alloc(1));
    writeFileSync(join(dirs.at(-1), 'voice/probe/last.bin'), Buffer.alloc(1));
    expect(checkDistSize(dirs.at(-1), undefined, undefined, undefined, layout).problems).toEqual([
      'the world probe (models/probe/, story/probe/ and code/probe/): 8000001 bytes in 9 files, the limit is 8000000',
      'the voice of the world probe (voice/probe/): 3000001 bytes in 4 files, the limit is 3000000',
    ]);
  });

  it('reads the worlds from the sources: the first one is DEFAULT_WORLD, the next ones are the other folders', () => {
    const src = folder({ 'index.ts': 0, 'sea/index.ts': 1, 'fairy/index.ts': 1, 'probe/load.ts': 1, 'notes.md': 1 });
    writeFileSync(join(src, 'index.ts'), "import { fairy } from './fairy';\nexport const WORLDS = [fairy];\n/** The id. */\nexport const DEFAULT_WORLD = 'fairy';\n");
    expect(sourceWorlds(src)).toEqual({ first: 'fairy', worlds: ['probe', 'sea'] });
    writeFileSync(join(src, 'index.ts'), 'export const DEFAULT_WORLD: WorldId = "sea";\n');
    expect(sourceWorlds(src)).toEqual({ first: 'sea', worlds: ['fairy', 'probe'] });
    // No first world named: every folder would be a next world, and the first load would be measured without its own files.
    writeFileSync(join(src, 'index.ts'), 'export const WORLDS = [fairy];\n');
    expect(() => sourceWorlds(src)).toThrow('does not name the first world');
  });

  it('reads the worlds of the installation: the ids listed in INSTALLED, none when it is missing', () => {
    const src = folder({ 'index.ts': 0 });
    writeFileSync(join(src, 'index.ts'), "export const DEFAULT_WORLD = 'fairy';\nexport const INSTALLED: readonly string[] = [DEFAULT_WORLD, 'hub', \"sky\"];\n");
    expect(installedWorlds(src)).toEqual(['hub', 'sky']);
    writeFileSync(join(src, 'index.ts'), "export const DEFAULT_WORLD = 'fairy';\n");
    expect(installedWorlds(src)).toEqual([]);
    expect(installedWorlds()).toContain('hub');
  });

  it('measures the real build by the worlds of src/worlds/ when the worlds are not given', () => {
    const real = sourceWorlds();
    expect(real.first).toMatch(/^[a-z][a-z0-9_]*$/);
    expect(existsSync(new URL(`../src/worlds/${real.first}/index.ts`, import.meta.url))).toBe(true);
    expect(real.worlds).not.toContain(real.first);
    const r = checkDistSize(folder({ 'a.glb': 10 }));
    expect(r.first).toBe(real.first);
    expect(r.worlds.map((w) => w.id)).toEqual(real.worlds.filter((id) => !installedWorlds().includes(id)));   // the hub is the core's
    // limits alone do not name the worlds
    expect(checkDistSize(folder({ 'a.glb': 10 }), 1000, 1000, 1000, { maxWorld: 1 }).first).toBe(real.first);
    // an unreadable folder still tells the first world; there is nothing to lay out
    const missing = checkDistSize(join(tmpdir(), 'no-such-dist-folder-at-all'), 1000, 1000, 1000, two);
    expect([missing.first, missing.worlds]).toEqual(['fairy', []]);
  });

  it('sums the result up in one line for the step "dist size": the first load and every next world', () => {
    const r = checkDistSize(folder({ 'assets/index.js': 915_028, 'models/hero/base.glb': 500_000, 'voice/intro.mp3': 120_000, 'models/probe/tree.glb': 250_000, 'story/probe/01.webp': 40_000, 'voice/probe/a.mp3': 30_000 }), undefined, undefined, undefined, { worlds: ['probe', 'sea'], first: 'fairy' });
    expect(r.problems).toEqual([]);
    expect(sizeSummary(r)).toBe('the core and the first world (fairy): 1.42 MB of the game and 0.12 MB of voice; the world probe: 0.29 MB of models, frames and code and 0.03 MB of voice; '
      + 'the world sea: 0.00 MB of models, frames and code and 0.00 MB of voice; 6 files; the heaviest: assets/index.js, 0.92 MB');
    const alone = checkDistSize(folder({ 'assets/index.js': 915_028, 'voice/intro.mp3': 120_000 }), undefined, undefined, undefined, { worlds: [] });
    expect(sizeSummary(alone)).toBe('the core and the first world: 0.92 MB of the game and 0.12 MB of voice; 2 files; the heaviest: assets/index.js, 0.92 MB');
    // a result of before the worlds, and one with nothing measured
    expect(sizeSummary({ total: 10_458_229, voice: 2_895_344, files: 573, heaviest: null, problems: [] })).toBe('the core and the first world: 10.46 MB of the game and 2.90 MB of voice; 573 files');
  });
});
