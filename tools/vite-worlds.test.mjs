// Runs in `npm test`: the build's list of the next worlds (tools/vite-worlds.mjs, TECH-09) on prepared folders and a
// prepared bundle - which worlds a build has, what is left out of the service worker's list, which addresses its
// route takes, and worlds.json itself. The real builds are checked by `npm run e2e` (the step "worlds").
// Plain .mjs on purpose: the project has no @types/node and tsconfig.json type-checks everything under src/.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { PACKS, PACK_IDS } from './world-files.mjs';
import { sourceWorlds } from './dist-size.mjs';
import { HERO_NEW_DIR, HERO_NEW_ROUTE, HERO_SEASON_DIR, HERO_SEASON_ROUTE, heroNewCache, heroNewFolder, heroSeasonCache, heroSeasonFolder, PACKS_CACHE, PACKS_LIST, PIP_DIR, PIP_ROUTE, WORLDS_CACHE, WORLDS_LIST, packList, pipCache, pipRevision, WORLD_EXTRA_FILES, buildWorlds, extraFiles, greyWorldFiles, listWorlds, publicWorldFiles, worldChunkFile, worldGlobs, worldList, worldRoute } from './vite-worlds.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dirs = [];
afterAll(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });
/** A folder with the given files: { 'models/ocean/a.glb': 'text', ... }. */
function folder(files) {
  const dir = mkdtempSync(join(tmpdir(), 'vite-worlds-'));
  dirs.push(dir);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(dir, path, '..'), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
}
const sha256 = (text) => createHash('sha256').update(text).digest('hex');
const bytes = (files) => Object.entries(files).map(([path, text]) => ({ path, bytes: Buffer.from(text) }));

describe('buildWorlds: the next worlds of a build', () => {
  const src = () => folder({ 'index.ts': "export const DEFAULT_WORLD = 'fairy';", 'fairy/index.ts': '', 'ocean/index.ts': '', 'probe/index.ts': '' });

  it('every world of the sources but the first one; the test world only in the mode named after it', () => {
    expect(buildWorlds('production', 'probe', src())).toEqual(['ocean']);
    expect(buildWorlds('development', 'probe', src())).toEqual(['ocean']);
    expect(buildWorlds('probe', 'probe', src())).toEqual(['ocean', 'probe']);
  });

  it('a world of the installation is no next world: its files are precached with the core', () => {
    const dir = src();
    writeFileSync(join(dir, 'index.ts'), "export const DEFAULT_WORLD = 'fairy';\nexport const INSTALLED: readonly string[] = [DEFAULT_WORLD, 'ocean'];\n");
    expect(buildWorlds('production', 'probe', dir)).toEqual([]);
    expect(buildWorlds('probe', 'probe', dir)).toEqual(['probe']);
  });

  it('the sources as they are: the hub is installed, so the published build has no next world, the probe build the probe world', () => {
    // the worlds of a mode as vite.config.ts names them (the grey forest, sea, Sweet Land and Sky Islands have folders of their own too)
    const modes = { probe: 'probe', forest: 'grey', sea: 'grey', sweet: 'grey', sky: 'grey', reserve: 'grey' };
    // «Моя галявина» (WORLD-29) is in no mode of this map: every build has it
    expect(buildWorlds('production', modes)).toEqual(['glade']);
    expect(buildWorlds('probe', modes)).toEqual(['glade', 'probe']);
  });

  it('a map of worlds and modes: each world of it only in its own mode (the grey forest, WORLD-12)', () => {
    const more = () => folder({ 'index.ts': "export const DEFAULT_WORLD = 'fairy';", 'fairy/index.ts': '', 'forest/index.ts': '', 'probe/index.ts': '' });
    const modes = { probe: 'probe', forest: 'grey', sea: 'grey', sweet: 'grey', sky: 'grey', reserve: 'grey' };
    expect(buildWorlds('production', modes, more())).toEqual([]);
    expect(buildWorlds('grey', modes, more())).toEqual(['forest']);
    expect(buildWorlds('probe', modes, more())).toEqual(['probe']);
    // the sources as they are: the grey build has the forest, the sea, the Sweet Land and the Sky Islands, every build the glade
    expect(buildWorlds('production', modes)).toEqual(['glade']);
    expect(buildWorlds('grey', modes)).toEqual(['forest', 'glade', 'reserve', 'sea', 'sky', 'sweet']);
  });
});

describe('what the service worker leaves out and what its route takes', () => {
  it('worldGlobs: the four folders of every next world (its code too); nothing without next worlds', () => {
    expect(worldGlobs(['ocean', 'space'])).toEqual(['models/ocean/**', 'voice/ocean/**', 'story/ocean/**', 'code/ocean/**', 'models/space/**', 'voice/space/**', 'story/space/**', 'code/space/**']);
    expect(worldGlobs([])).toEqual([]);
  });

  it('worldChunkFile: the chunk a next world is entered by lies in its folder code/<id>/; every other chunk in assets/', () => {
    const name = worldChunkFile(['ocean', 'space']);
    expect(name({ facadeModuleId: '/src/src/worlds/ocean/index.ts' })).toBe('code/ocean/[name]-[hash].js');
    expect(name({ facadeModuleId: 'C:\\game\\src\\worlds\\space\\index.ts' })).toBe('code/space/[name]-[hash].js');
    // a module of the world that two worlds share, the first world, the core, a world the build does not have
    for (const id of ['/src/src/worlds/ocean/magic.ts', '/src/src/worlds/fairy/index.ts', '/src/src/main.ts', '/src/src/worlds/moon/index.ts', null, undefined]) {
      expect([id, name({ facadeModuleId: id })]).toEqual([id, 'assets/[name]-[hash].js']);
    }
    expect(worldChunkFile([])({ facadeModuleId: '/src/src/worlds/ocean/index.ts' })).toBe('assets/[name]-[hash].js');
  });

  it('worldChunkFile: the chunk of a pack\'s entry module lies in code/<id>/ too; the pack of the logic tasks is src/logic/index.ts', () => {
    const name = worldChunkFile(['ocean'], { riddles: 'src/riddles/index.ts' });
    expect(name({ facadeModuleId: '/game/src/riddles/index.ts' })).toBe('code/riddles/[name]-[hash].js');
    expect(name({ facadeModuleId: 'C:\\game\\src\\riddles\\index.ts' })).toBe('code/riddles/[name]-[hash].js');
    // another module of the pack, a module that only ends alike, the entry of another folder of that name
    for (const id of ['/game/src/riddles/rows.ts', '/game/src/riddles/index.test.ts', '/game/other/riddles/index.ts', '/game/src/worlds/riddles/index.ts']) {
      expect([id, name({ facadeModuleId: id })]).toEqual([id, 'assets/[name]-[hash].js']);
    }
    expect(name({ facadeModuleId: '/game/src/worlds/ocean/index.ts' })).toBe('code/ocean/[name]-[hash].js');
    // the packs the build has, when none are named
    expect(PACKS).toEqual({ logic: 'src/logic/index.ts', seasons: 'src/seasons/index.ts', prologue: 'src/prologue/index.ts' });
    expect(PACK_IDS).toEqual(['logic', 'seasons', 'prologue']);
    expect(worldChunkFile([])({ facadeModuleId: '/game/src/logic/index.ts' })).toBe('code/logic/[name]-[hash].js');
    expect(worldChunkFile([])({ facadeModuleId: '/game/src/seasons/index.ts' })).toBe('code/seasons/[name]-[hash].js');
    for (const entry of Object.values(PACKS)) expect(existsSync(join(root, entry)), entry).toBe(true);
    // its folders are out of the service worker's list and have a route (into the packs' own cache), as a next world's
    expect(worldGlobs(['logic'])).toEqual(['models/logic/**', 'voice/logic/**', 'story/logic/**', 'code/logic/**']);
    expect(worldRoute(PACK_IDS).test('https://x.test/academy/voice/seasons/fairy_winter.mp3')).toBe(true);
    expect(worldRoute(PACK_IDS).test('https://x.test/academy/code/logic/index-abc.js')).toBe(true);
    expect(worldRoute(PACK_IDS).test('https://x.test/academy/voice/logic/lq_matrix.mp3')).toBe(true);
    expect(worldRoute(PACK_IDS).test('https://x.test/academy/assets/index-abc.js')).toBe(false);
  });

  it('a pack is no world: no pack is named as a world of the sources, and the next worlds of no build have one', () => {
    const { first, worlds } = sourceWorlds();
    for (const id of PACK_IDS) expect([first, ...worlds], id).not.toContain(id);
    for (const mode of ['production', 'probe', 'grey']) {
      expect(buildWorlds(mode, { probe: 'probe' }).filter((id) => PACK_IDS.includes(id)), mode).toEqual([]);
    }
    // the route of the worlds' cache does not take a pack's files: they are kept in the packs' own
    const worldsRoute = worldRoute(buildWorlds('production', { probe: 'probe' }));
    expect(worldsRoute.test('https://x.test/academy/code/logic/logic-abc.js')).toBe(false);
    expect(worldsRoute.test('https://x.test/academy/voice/logic/lq_read.mp3')).toBe(false);
  });

  it('worldRoute: no route without next worlds', () => {
    expect(worldRoute([])).toBeNull();
  });

  it('worldRoute: the files inside the folders of the next worlds, wherever the game is served from', () => {
    const route = worldRoute(['ocean', 'space']);
    for (const url of ['https://x.test/models/ocean/reef.glb', 'https://x.test/academy/voice/ocean/hi.mp3', 'http://127.0.0.1:4351/story/space/deep/1.webp']) {
      expect(route.test(url), url).toBe(true);
    }
    for (const url of [
      'https://x.test/models/fairy/tree.glb',        // the first world
      'https://x.test/models/ocean.glb',             // only named after a world
      'https://x.test/assets/ocean/chunk.js',        // not a folder of files
      'https://x.test/models/oceanic/reef.glb',      // another folder
      'https://x.test/bank/ocean/q.mp3',
      'https://x.test/models/ocean/',                // no file
    ]) expect(route.test(url), url).toBe(false);
  });

  it('worldRoute: an address with a query is not the route\'s - the download asks the network past it', () => {
    const route = worldRoute(['ocean']);
    expect(route.test('https://x.test/models/ocean/reef.glb?v=abc')).toBe(false);
    expect(route.test('https://x.test/models/ocean/reef.glb#x')).toBe(false);
  });

  it('worldRoute: an id is taken as text, not as a pattern', () => {
    const route = worldRoute(['a.b']);
    expect(route.test('https://x.test/models/a.b/x.glb')).toBe(true);
    expect(route.test('https://x.test/models/aXb/x.glb')).toBe(false);
  });
});

describe('listWorlds: worlds.json', () => {
  const FILES = {
    'models/ocean/reef.glb': 'reef', 'models/ocean/deep/fish.glb': 'a fish', 'voice/ocean/hi.mp3': 'hi', 'story/ocean/1.webp': 'frame',
    'models/space/s.glb': 'ship', 'models/fairy/tree.glb': 'tree', 'models/ocean.glb': 'not a folder', 'assets/ocean-AbCd.js': 'code',
    'bank/q.mp3': 'bank', 'index.html': 'page',
  };

  it('names the cache and, for every next world, its files with address, size and fingerprint, sorted by address', () => {
    const list = listWorlds(bytes(FILES), ['space', 'ocean']);
    expect(list.cache).toBe(WORLDS_CACHE);
    expect(Object.keys(list.worlds)).toEqual(['ocean', 'space']);
    expect(list.worlds.ocean.files).toEqual([
      { url: 'models/ocean/deep/fish.glb', size: 6, revision: sha256('a fish') },
      { url: 'models/ocean/reef.glb', size: 4, revision: sha256('reef') },
      { url: 'story/ocean/1.webp', size: 5, revision: sha256('frame') },
      { url: 'voice/ocean/hi.mp3', size: 2, revision: sha256('hi') },
    ]);
    expect(list.worlds.ocean.size).toBe(17);
    expect(list.worlds.space).toMatchObject({ size: 4, files: [{ url: 'models/space/s.glb', size: 4, revision: sha256('ship') }] });
  });

  it('the size is counted in bytes, not in characters', () => {
    expect(listWorlds(bytes({ 'voice/ocean/a.mp3': 'привіт' }), ['ocean']).worlds.ocean).toMatchObject({ size: 12, files: [{ size: 12 }] });
  });

  it('the fingerprint of a world changes with the bytes of any file and with the set of files, and with nothing else', () => {
    const of = (files, worlds = ['ocean']) => listWorlds(bytes(files), worlds).worlds.ocean.revision;
    const base = of(FILES);
    expect(base).toMatch(/^[0-9a-f]{64}$/);
    expect(of({ ...FILES, 'index.html': 'another page', 'models/space/s.glb': 'another ship' }, ['ocean', 'space'])).toBe(base);
    expect(of({ ...FILES, 'voice/ocean/hi.mp3': 'ho' })).not.toBe(base);
    expect(of({ ...FILES, 'voice/ocean/bye.mp3': 'bye' })).not.toBe(base);
    const { 'story/ocean/1.webp': _gone, ...less } = FILES;
    expect(of(less)).not.toBe(base);
  });

  it('a world without a file of its own is not listed; without next worlds the list is empty', () => {
    expect(listWorlds(bytes(FILES), ['ocean', 'plain']).worlds).not.toHaveProperty('plain');
    expect(listWorlds(bytes(FILES), [])).toEqual({ cache: WORLDS_CACHE, worlds: {} });
    // the list of the packs: another cache, its groups under another name
    expect(listWorlds(bytes(FILES), [], 'packs', 'packs')).toEqual({ cache: 'packs', packs: {} });
    expect(Object.keys(listWorlds(bytes(FILES), ['ocean'], 'packs', 'packs').packs)).toEqual(['ocean']);
  });
});

describe('publicWorldFiles: the files of the next worlds under public/', () => {
  it('finds the files of the three folders of each world, deep ones too, and nothing else', () => {
    const dir = folder({
      'models/ocean/reef.glb': 'reef', 'models/ocean/deep/fish.glb': 'a fish', 'voice/ocean/hi.mp3': 'hi', 'story/ocean/1.webp': 'frame',
      'models/hero/hero.glb': 'hero', 'voice/play.mp3': 'play', 'bank/ocean/q.mp3': 'bank', 'ocean/x.txt': 'x',
    });
    const found = publicWorldFiles(dir, ['ocean', 'space']);
    expect(found.map((f) => f.path).sort()).toEqual(['models/ocean/deep/fish.glb', 'models/ocean/reef.glb', 'story/ocean/1.webp', 'voice/ocean/hi.mp3']);
    expect(found.find((f) => f.path === 'voice/ocean/hi.mp3').bytes.toString()).toBe('hi');
  });
});

describe('worldList: the plugin that writes worlds.json into the build', () => {
  /** Runs the plugin's hooks as the bundler does; returns what it emitted and its entry for the service worker's list. */
  function build(worlds, bundle, publicDir = '', make = worldList) {
    const plugin = make(worlds);
    const emitted = [];
    plugin.configResolved({ publicDir });
    plugin.generateBundle.call({ emitFile: (f) => emitted.push(f) }, {}, bundle);
    return { plugin, emitted, precache: (entries) => plugin.api.precache(entries) };
  }
  const asset = (fileName, source) => ({ type: 'asset', fileName, source });
  const chunk = (fileName) => ({ type: 'chunk', fileName, code: 'x' });

  it('is a plugin of the build only', () => {
    expect(worldList([])).toMatchObject({ name: 'world-list', apply: 'build' });
  });

  it('lists the files another plugin emitted and the ones under public/ together', () => {
    const pub = folder({ 'models/ocean/reef.glb': 'reef', 'models/hero/hero.glb': 'hero' });
    const bundle = {
      'story/ocean/1.webp': asset('story/ocean/1.webp', Buffer.from('frame')), 'voice/ocean/hi.mp3': asset('voice/ocean/hi.mp3', 'hi'),
      'assets/ocean-AbCd.js': chunk('assets/ocean-AbCd.js'), 'assets/index.css': asset('assets/index.css', 'css'),
    };
    const { emitted, precache } = build(['ocean'], bundle, pub);
    expect(emitted.length).toBe(1);
    expect(emitted[0]).toMatchObject({ type: 'asset', fileName: WORLDS_LIST });
    const list = JSON.parse(emitted[0].source);
    expect(list).toEqual(listWorlds(bytes({ 'models/ocean/reef.glb': 'reef', 'story/ocean/1.webp': 'frame', 'voice/ocean/hi.mp3': 'hi' }), ['ocean']));
    expect(list.worlds.ocean.files.map((f) => f.url)).toEqual(['models/ocean/reef.glb', 'story/ocean/1.webp', 'voice/ocean/hi.mp3']);
    // The list joins the service worker's own list: the game reads it without network.
    const md5 = createHash('md5').update(emitted[0].source).digest('hex');
    expect(precache([{ url: 'index.html', revision: '1', size: 4 }])).toEqual({
      manifest: [{ url: 'index.html', revision: '1', size: 4 }, { url: WORLDS_LIST, revision: md5, size: emitted[0].source.length }], warnings: [],
    });
  });

  it('lists the code of a world too: its chunk in code/<id>/, by the bytes the build writes; a chunk of assets/ is the core\'s', () => {
    const bundle = {
      'code/ocean/ocean-AbCd.js': { type: 'chunk', fileName: 'code/ocean/ocean-AbCd.js', code: 'the code of the ocean' },
      'assets/magic-EfGh.js': chunk('assets/magic-EfGh.js'), 'models/ocean/reef.glb': asset('models/ocean/reef.glb', 'reef'),
    };
    const { emitted } = build(['ocean'], bundle);
    expect(JSON.parse(emitted[0].source).worlds.ocean.files).toEqual([
      { url: 'code/ocean/ocean-AbCd.js', size: 21, revision: sha256('the code of the ocean') },
      { url: 'models/ocean/reef.glb', size: 4, revision: sha256('reef') },
    ]);
  });

  it('a file emitted under the path of a static one wins, as in the build', () => {
    const pub = folder({ 'models/ocean/reef.glb': 'the static reef' });
    const { emitted } = build(['ocean'], { 'models/ocean/reef.glb': asset('models/ocean/reef.glb', 'the emitted reef') }, pub);
    expect(JSON.parse(emitted[0].source).worlds.ocean.files).toEqual([{ url: 'models/ocean/reef.glb', size: 16, revision: sha256('the emitted reef') }]);
  });

  it('packList: the packs have a list of their own (packs.json) naming a cache of their own; a world\'s list never holds a pack', () => {
    expect([PACKS_LIST, PACKS_CACHE]).toEqual(['packs.json', 'packs']);
    expect(PACKS_CACHE).not.toBe(WORLDS_CACHE);
    expect(packList([])).toMatchObject({ name: 'pack-list', apply: 'build' });
    const bundle = {
      'code/riddles/riddles-AbCd.js': { type: 'chunk', fileName: 'code/riddles/riddles-AbCd.js', code: 'the code of the riddles' },
      'voice/riddles/read.mp3': asset('voice/riddles/read.mp3', 'read'),
      'models/ocean/reef.glb': asset('models/ocean/reef.glb', 'reef'), 'assets/index.css': asset('assets/index.css', 'css'),
    };
    const packs = build(['riddles'], bundle, '', packList);
    expect(packs.emitted.length).toBe(1);
    expect(packs.emitted[0]).toMatchObject({ type: 'asset', fileName: PACKS_LIST });
    const list = JSON.parse(packs.emitted[0].source);
    expect(Object.keys(list)).toEqual(['cache', 'packs']);
    expect(list.cache).toBe(PACKS_CACHE);
    expect(list.packs.riddles.files).toEqual([
      { url: 'code/riddles/riddles-AbCd.js', size: 23, revision: sha256('the code of the riddles') },
      { url: 'voice/riddles/read.mp3', size: 4, revision: sha256('read') },
    ]);
    expect(list.packs.riddles.size).toBe(27);
    // its list joins the service worker's own too: the game reads it without network
    const md5 = createHash('md5').update(packs.emitted[0].source).digest('hex');
    expect(packs.precache([])).toEqual({ manifest: [{ url: PACKS_LIST, revision: md5, size: packs.emitted[0].source.length }], warnings: [] });
    // the list of the worlds of the same build: the ocean alone, in the worlds' cache
    const worlds = JSON.parse(build(['ocean'], bundle).emitted[0].source);
    expect([worlds.cache, Object.keys(worlds.worlds), worlds.packs]).toEqual([WORLDS_CACHE, ['ocean'], undefined]);
    // a build without a file of a pack writes no list of packs
    expect(build(['riddles'], { 'models/ocean/reef.glb': asset('models/ocean/reef.glb', 'reef') }, '', packList).emitted).toEqual([]);
  });

  it('without a file of a next world nothing is written and the service worker\'s list stays as it is', () => {
    const pub = folder({ 'models/hero/hero.glb': 'hero', 'models/ocean/reef.glb': 'reef' });
    const entries = [{ url: 'index.html', revision: '1', size: 4 }];
    for (const run of [build([], { 'a.js': chunk('a.js') }, pub), build(['space'], { 'a.js': chunk('a.js') }, pub), build(['ocean'], {}, '')]) {
      expect(run.emitted).toEqual([]);
      expect(run.precache(entries)).toEqual({ manifest: entries, warnings: [] });
    }
  });
});

describe('vite.config.ts uses all of it', () => {
  const config = readFileSync(join(root, 'vite.config.ts'), 'utf8');

  it('the next worlds are the ones of the sources, the probe world by the mode of the build, the forest, the sea, the Sweet Land and the Sky Islands in every build', () => {
    expect(config).toMatch(/const next = buildWorlds\(mode, \{ \[PROBE_MODE\]: PROBE_MODE, reserve: GREY_MODE \}\);/);
    expect(config).toMatch(/^const GREY_MODE = 'grey';$/m);   // «Заповідник» (world 6): its grey build only
  });

  it('the sea takes its one file from where it lies: it swims with the probe world\'s clips, no second copy', () => {
    expect(WORLD_EXTRA_FILES).toEqual({ sea: { 'models/sea/swim.glb': 'worlds-test/probe/models/probe/swim.glb' } });
    for (const from of Object.values(WORLD_EXTRA_FILES.sea)) expect(existsSync(join(root, from)), from).toBe(true);
    expect(existsSync(join(root, 'worlds-data/sea/models/sea/swim.glb')), 'no second copy of the clips').toBe(false);
    // the sea's files are a next world's: never under public/ (copied whole into every build, precached with the core)
    expect(existsSync(join(root, 'public/models/sea')), 'the sea\'s files lie in worlds-data/sea').toBe(false);
    // a build gets them with the world, and only then
    expect(extraFiles(['forest', 'sea'])).toEqual(WORLD_EXTRA_FILES.sea);
    expect(extraFiles(['forest', 'sweet'])).toEqual({});
    // (`apart`: the next worlds and the packs - a pack keeps its files the way a next world does, LEARN-33)
    expect(config).toMatch(/^ {2}const apart = \[\.\.\.next, \.\.\.PACK_IDS\];$/m);
    expect(config).toMatch(/^ {6}worldFiles\(apart, extraFiles\(next\)\),$/m);
    expect(config).toMatch(/greyWorldFiles\(next, extra, root\)/);
  });

  it('a next world\'s own files (worlds-data/<id>/) are in its builds at their paths: the forest\'s in every build, a grey world\'s in the grey one alone', () => {
    // as vite.config.ts names them: «Заповідник» in its grey build alone (its voice lies in worlds-data/reserve/)
    const modes = { probe: 'probe', sweet: 'grey', sky: 'grey', reserve: 'grey' };
    const grey = greyWorldFiles(buildWorlds('grey', modes), {}, root);
    const forest = Object.keys(grey).filter((p) => p.startsWith('models/forest/'));
    // every file of worlds-data/forest, at the path the game asks for (models/forest/…), from where it lies
    expect(forest.length, 'the forest has its own models in worlds-data/forest').toBeGreaterThan(0);
    expect(forest).toContain('models/forest/borovik.glb');
    expect(grey['models/forest/borovik.glb']).toBe('worlds-data/forest/models/forest/borovik.glb');
    for (const from of Object.values(grey)) expect(existsSync(join(root, from)), from).toBe(true);
    // the published build (and the probe one) has the forest and the sea (published 2026-11-24) and «Моя галявина» (its voice,
    // VOICE-19; shut by its flag until it is published), not the Sweet Land nor the Sky Islands
    for (const mode of ['production', 'probe']) {
      const files = Object.keys(greyWorldFiles(buildWorlds(mode, modes), {}, root));
      expect(files, mode).toEqual(Object.keys(grey).filter((p) => /^(models|voice|story)\/(forest|sea|glade)\//.test(p)));
      expect(files.filter((p) => /^(models|voice|story)\/sea\//.test(p)).length, mode).toBeGreaterThan(0);
      expect(files.filter((p) => /^(models|voice|story)\/sweet\//.test(p)), mode).toEqual([]);
    }
    // a next world's files stay in worlds-data/, never under public/ (copied whole into every build, precached)
    expect(existsSync(join(root, 'public/models/forest')), 'the forest\'s files lie in worlds-data/forest').toBe(false);
  });

  it('a next world\'s chunk is named into its own folder (code/<id>/): out of the precache with the rest of the world', () => {
    expect(config).toMatch(/chunkFileNames: worldChunkFile\(next\)/);
  });

  it('their folders are left out of the service worker\'s list, next to the English clips (en/), the pictures (art/), Pip\'s model (Season 2) and the new heroine (?hero=new)', () => {
    expect(config).toMatch(/globIgnores: \['en\/\*\*', `\$\{ART_BANK\}\/\*\*`, 'models\/pip\/\*\*', 'models\/hero-new\/\*\*', 'models\/hero-season\/\*\*', \.\.\.worldGlobs\(apart\)\]/);
  });

  it('Pip\'s model has a route of its own into the cache of its revision, the name the page writes (src/game/pip-load.ts)', () => {
    expect(config).toMatch(/const pipRev = pipRevision\(\);/);
    expect(config).toMatch(/__PIP_REV__: JSON\.stringify\(pipRev\)/);
    expect(config).toMatch(/urlPattern: PIP_ROUTE, handler: 'CacheFirst',\s+options: \{ cacheName: pipCache\(pipRev\), cacheableResponse: \{ statuses: \[200\] \} \}/);
    expect(readFileSync(join(root, 'src/game/pip-load.ts'), 'utf8')).toMatch(/export const pipCache = \(rev: string\) => `pip-\$\{rev\}`;/);
  });

  it('the English clips (en/) have a route of their own into the cache "en", kept in full as the bank', () => {
    // (the route takes the address with the revision of the clip's bytes, tools/clip-revisions.mjs)
    expect(config).toMatch(/urlPattern: clipRoute\('en'\), handler: 'CacheFirst',\s+options: \{ cacheName: 'en', cacheableResponse: \{ statuses: \[200\] \}, rangeRequests: true,/);
  });

  it('the list is written after the plugin that emits the probe world\'s files, and joins the service worker\'s list', () => {
    expect(config).toMatch(/^ {2}const list = worldList\(next\);$/m);
    expect(config.indexOf('[probeFiles()]')).toBeGreaterThan(0);
    expect(config.indexOf('\n      list,\n')).toBeGreaterThan(config.indexOf('[probeFiles()]'));
    expect(config.indexOf('VitePWA(')).toBeGreaterThan(config.indexOf('\n      list,\n'));
    expect(config).toMatch(/manifestTransforms: \[list\.api\.precache, packs\.api\.precache\]/);
  });

  it('the packs have their own list, written next to the worlds\', and their own route into their own cache (a pack is no world)', () => {
    expect(config).toMatch(/^ {2}const packs = packList\(PACK_IDS\);$/m);
    expect(config).toMatch(/^ {2}const packRoute = worldRoute\(PACK_IDS\);$/m);
    expect(config.indexOf('\n      packs,\n')).toBeGreaterThan(config.indexOf('\n      list,\n'));
    expect(config.indexOf('VitePWA(')).toBeGreaterThan(config.indexOf('\n      packs,\n'));
    expect(config).toMatch(/urlPattern: packRoute, handler: 'CacheFirst' as const,\s+options: \{ cacheName: PACKS_CACHE, cacheableResponse: \{ statuses: \[200\] \}, rangeRequests: true \}/);
    // the game asks for that very list (src/game/pack-load.ts) with a cache of its own (src/main.ts)
    expect(readFileSync(join(root, 'src/game/pack-load.ts'), 'utf8')).toMatch(new RegExp(`export const PACK_LIST = '${PACKS_LIST}';`));
    const main = readFileSync(join(root, 'src/main.ts'), 'utf8');
    expect(main).toMatch(/^const worlds = createWorldCache\(\);$/m);
    expect(main).toMatch(/^const packCache = createWorldCache\(undefined, PACK_LIST\);$/m);
    expect(main).toMatch(/^ {2}cache: packCache, load: /m);
  });

  it('the files of the next worlds have a route of their own into the cache the list names; the English clips keep their own', () => {
    expect(config).toMatch(/^ {2}const route = worldRoute\(next\);$/m);
    expect(config).toMatch(/urlPattern: route, handler: 'CacheFirst' as const,\s+options: \{ cacheName: WORLDS_CACHE, cacheableResponse: \{ statuses: \[200\] \}, rangeRequests: true \}/);
    expect(config).toMatch(/urlPattern: clipRoute\('en'\), handler: 'CacheFirst',\s+options: \{ cacheName: 'en',/);
  });

  it('the update of the game stays as it was (TECH-13)', () => {
    expect(config).toMatch(/registerType: 'prompt'/);
    expect(config).toMatch(/clientsClaim: true, skipWaiting: false,/);
  });
});

describe('the new heroine\'s lazy folder (models/hero-new/, ?hero=new)', () => {
  it('her route takes her plain addresses into the cache the page writes (src/game/hero-new-load.ts), and nothing else', () => {
    expect(HERO_NEW_DIR).toBe('public/models/hero-new');
    expect(heroNewCache('abc')).toBe('hero-new-abc');
    expect(readFileSync(join(root, 'src/game/hero-new-load.ts'), 'utf8')).toMatch(/export const heroNewCache = \(rev: string\) => `hero-new-\$\{rev\}`;/);
    const base = 'https://example.test/academy/';
    expect(['models/hero-new/child.glb', 'models/hero-new/tex/T_HeroNew_BaseColor.webp', 'models/hero-new/icons/cut-mint.webp'].map((u) => HERO_NEW_ROUTE.test(base + u))).toEqual([true, true, true]);
    expect(['models/hero-new/child.glb?v=abc', 'models/hero/child.glb', 'models/hero-newer/x.glb', 'models/hero-new/x.mp3'].map((u) => HERO_NEW_ROUTE.test(base + u))).toEqual([false, false, false, false]);
  });

  it('the build tells the page the revision and every file of her folder; the config routes them and keeps them out of the list', () => {
    const { rev, files } = heroNewFolder(root);
    const dir = join(root, HERO_NEW_DIR);
    const disk = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
      .map((f) => relative(join(root, 'public'), join(f.parentPath, f.name)).split(sep).join('/')).sort();
    expect(rev).toMatch(/^[0-9a-f]{12}$/);
    expect(files).toEqual(disk);
    expect(files).toContain('models/hero-new/child.glb');
    expect(heroNewFolder(join(root, 'no-such-root'))).toEqual({ rev: 'none', files: [] });
    const config = readFileSync(join(root, 'vite.config.ts'), 'utf8');
    expect(config).toMatch(/const heroNew = heroNewFolder\(\);/);
    expect(config).toMatch(/__HERO_NEW__: JSON\.stringify\(heroNew\)/);
    expect(config).toMatch(/urlPattern: HERO_NEW_ROUTE, handler: 'CacheFirst',\s+options: \{ cacheName: heroNewCache\(heroNew\.rev\), cacheableResponse: \{ statuses: \[200\] \} \}/);
  });
});

describe('her season wear\'s lazy folder (models/hero-season/, the lead 2026-12-11)', () => {
  it('has a route, a cache and a revision of its own, routed and kept out of the list by the config', () => {
    expect(HERO_SEASON_DIR).toBe('public/models/hero-season');
    expect(heroSeasonCache('abc')).toBe('hero-season-abc');
    expect(readFileSync(join(root, 'src/game/hero-new-load.ts'), 'utf8')).toMatch(/export const heroSeasonCache = \(rev: string\) => `hero-season-\$\{rev\}`;/);
    const base = 'https://example.test/academy/';
    expect(['models/hero-season/season.glb', 'models/hero-season/tex/T_HeroSeason_BaseColor.webp', 'models/hero-season/x.glb?v=a', 'models/hero-new/child.glb']
      .map((u) => HERO_SEASON_ROUTE.test(base + u))).toEqual([true, true, false, false]);
    expect(HERO_NEW_ROUTE.test(`${base}models/hero-season/season.glb`)).toBe(false);
    const { rev, files } = heroSeasonFolder(root);
    expect(rev).toMatch(/^[0-9a-f]{12}$/);
    expect(files.filter((f) => !f.startsWith('models/hero-season/icons/'))).toEqual(['models/hero-season/season.glb', 'models/hero-season/tex/T_HeroSeason_BaseColor.webp']);
    expect(files.filter((f) => f.startsWith('models/hero-season/icons/'))).toHaveLength(8);   // the shop's tiles
    const config = readFileSync(join(root, 'vite.config.ts'), 'utf8');
    expect(config).toMatch(/const heroSeason = heroSeasonFolder\(\);/);
    expect(config).toMatch(/__HERO_SEASON__: JSON\.stringify\(heroSeason\)/);
    expect(config).toMatch(/urlPattern: HERO_SEASON_ROUTE, handler: 'CacheFirst',\s+options: \{ cacheName: heroSeasonCache\(heroSeason\.rev\), cacheableResponse: \{ statuses: \[200\] \} \}/);
  });
});

describe('Pip\'s lazy model (models/pip/, decision 2026-11-28)', () => {
  it('is kept under a cache named by its revision; the route takes his plain addresses only', () => {
    expect(PIP_DIR).toBe('public/models/pip');
    expect(pipCache('abc')).toBe('pip-abc');
    const base = 'https://example.org/game/';
    expect(['models/pip/pip.glb', 'models/pip/tex/pip.webp'].map((u) => PIP_ROUTE.test(base + u))).toEqual([true, true]);
    // the page's own download (?v=<revision>) goes past the route to the network; nothing else is Pip's
    expect(['models/pip/pip.glb?v=abc', 'models/extra/cat.glb', 'models/pip.glb', 'models/pipe/x.glb', 'models/pip/x.mp3'].map((u) => PIP_ROUTE.test(base + u))).toEqual([false, false, false, false, false]);
  });

  it('the revision changes with the bytes or the names of his files, not with anything else', () => {
    const a = folder({ 'public/models/pip/pip.glb': 'glb', 'public/models/pip/tex/pip.webp': 'webp', 'public/models/extra/cat.glb': 'cat' });
    const same = folder({ 'public/models/pip/pip.glb': 'glb', 'public/models/pip/tex/pip.webp': 'webp', 'public/models/extra/cat.glb': 'another cat' });
    const changed = folder({ 'public/models/pip/pip.glb': 'glb', 'public/models/pip/tex/pip.webp': 'webp2' });
    const named = folder({ 'public/models/pip/pip.glb': 'glb', 'public/models/pip/tex/pap.webp': 'webp' });
    expect(pipRevision(a)).toMatch(/^[0-9a-f]{12}$/);
    expect(pipRevision(same)).toBe(pipRevision(a));
    expect(pipRevision(changed)).not.toBe(pipRevision(a));
    expect(pipRevision(named)).not.toBe(pipRevision(a));
    expect(pipRevision(folder({ 'public/models/extra/cat.glb': 'cat' }))).toBe('none');
    // the shipped folder has one
    expect(pipRevision(root)).toMatch(/^[0-9a-f]{12}$/);
  });
});
