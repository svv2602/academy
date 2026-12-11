import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { HERO_NEW_ROUTE, HERO_SEASON_ROUTE, PACKS_CACHE, PIP_ROUTE, WORLDS_CACHE, buildWorlds, heroNewCache, heroNewFolder, heroSeasonCache, heroSeasonFolder, packList, pipCache, pipRevision, extraFiles, greyWorldFiles, worldChunkFile, worldGlobs, worldList, worldRoute } from './tools/vite-worlds.mjs';
import { PACK_IDS } from './tools/world-files.mjs';
import { ART_BANK, artRevisions, artRoute, clipRevisions, clipRoute } from './tools/clip-revisions.mjs';

// The version shown in the parents' section (TECH-10): the day of the build and the short commit number, nothing
// else. Sources without git (an archive) still build: the number is then the placeholder. tools/e2e.mjs works the
// number out the same way and the walkthrough compares it with the one on the screen.
const NO_COMMIT = 'no-git';
function commit(): string {
  try {
    const out = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return /^[0-9a-f]{4,40}$/.test(out) ? out : NO_COMMIT;
  } catch { return NO_COMMIT; }
}

// Pip's model (public/models/pip/, Season 2) is not part of the first load (decision of 2026-11-28, variant (а)): out of
// the service worker's list, kept in a cache of its own named by the revision of his files (tools/vite-worlds.mjs
// `pipRevision`, PIP_ROUTE: why the name and not the addresses carry it). The page is told the revision (`__PIP_REV__`)
// and brings the files into that cache in the background once the first world is finished (src/game/pip-load.ts).
// The probe world (src/worlds/probe/, TECH-15) is a test world: its files live in worlds-test/probe/, outside public/,
// under the paths the game asks for them (models/probe/…, story/probe/…). Only a build made with `--mode probe`
// (tools/worlds.mjs: `vite build --mode probe --outDir dist-probe`) lists the world in the registry
// (src/worlds/index.ts) and gets these files, at the same paths; the published build (`npm run build`) has neither.
const PROBE_MODE = 'probe';
/** The mode of the grey build (WORLD-12): a next world in its grey build is listed only there (src/worlds/index.ts). */
const GREY_MODE = 'grey';
const PROBE_FILES = 'worlds-test/probe';
function probeFiles(): Plugin {
  let from = PROBE_FILES;
  return {
    name: 'probe-world-files',
    apply: 'build',
    configResolved(config) { from = join(config.root, PROBE_FILES); },
    generateBundle() {
      for (const f of readdirSync(from, { recursive: true, withFileTypes: true })) {
        if (!f.isFile() || f.name === 'README.md') continue;
        const file = join(f.parentPath, f.name);
        this.emitFile({ type: 'asset', fileName: relative(from, file).split(sep).join('/'), source: readFileSync(file) });
      }
    },
  };
}

// The files of the next worlds of a build that lie outside public/ (tools/vite-worlds.mjs `greyWorldFiles`): every
// file of worlds-data/<id>/ of a next world of the build, put in under the path the world asks for (the forest's
// characters, models/forest/…, written there by tools/assets.mjs; the voice, voice/<id>/…, written there by
// tools/gen_voice.py - outside public/, which every build copies whole). The published build has the forest and the
// sea (published 2026-11-24), the Sweet Land (2026-11-26) and the Sky Islands (2026-11-27) and gets their files; a grey
// build (WORLD-12, `--mode grey`) has the same worlds now (a next world in its grey build is listed as `<id>: 'grey'`). A
// world's files from elsewhere (tools/vite-worlds.mjs WORLD_EXTRA_FILES: the sea's swimming clips, the probe world's
// copy) too, under its folder - models/sea/ counts them in the sea's own budget.
function worldFiles(next: string[], extra: Record<string, string>): Plugin {
  let root = '.';
  return {
    name: 'world-data-files',
    apply: 'build',
    configResolved(config) { root = config.root; },
    generateBundle() {
      for (const [fileName, from] of Object.entries(greyWorldFiles(next, extra, root))) this.emitFile({ type: 'asset', fileName, source: readFileSync(join(root, from)) });
    },
  };
}

// The next worlds of this build (TECH-09, decision Q14): every world of src/worlds/ after the first one; the probe
// world only in its own mode. The installation caches the core and the first world; the folders of a next world
// (models/<id>/, voice/<id>/, story/<id>/) stay out of the service worker's list, the build lists their files in
// worlds.json (tools/vite-worlds.mjs) and the service worker keeps them in the cache "worlds": a file is put there
// when the page first asks for it, and by the download in the background while the previous world is played
// (src/core/worldcache.ts). A build without a next world would get none of this; the published game has the forest.
export default defineConfig(({ mode }) => {
  // the forest, the sea, the Sweet Land and the Sky Islands in every build (src/worlds/index.ts); the probe world in its
  // own; «Заповідник» (world 6) only in its grey build (WORLD-12, `--mode grey`)
  const next = buildWorlds(mode, { [PROBE_MODE]: PROBE_MODE, reserve: GREY_MODE });
  // The packs (tools/world-files.mjs PACKS: the logic tasks, LEARN-33) are kept apart from the installation the same
  // way - their folders code/<id>/ and voice/<id>/ out of the service worker's list, brought by the game in the
  // background (src/game/pack-load.ts) - but apart from the worlds too: a list of their own (packs.json) and a cache
  // of their own, so worlds.json and the cache "worlds" hold the worlds alone.
  const apart = [...next, ...PACK_IDS];
  const list = worldList(next);
  const route = worldRoute(next);
  const packs = packList(PACK_IDS);
  const packRoute = worldRoute(PACK_IDS);
  const pipRev = pipRevision();
  // The new heroine's folder (?hero=new), lazy the same way: its revision names her cache, its files are the loader's list.
  const heroNew = heroNewFolder();
  const heroSeason = heroSeasonFolder();
  // The revisions of the clips of the two lazy banks, in their addresses (tools/clip-revisions.mjs: why).
  const enRev = clipRevisions('public/en');
  const bankRev = clipRevisions('public/bank');
  // The pictures (public/art/, src/core/art.ts): a lazy bank of pictures, their addresses with revisions the same way.
  const artRev = artRevisions('public/art');
  return {
    base: './',
    define: { __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)), __BUILD_COMMIT__: JSON.stringify(commit()), __PIP_REV__: JSON.stringify(pipRev), __HERO_NEW__: JSON.stringify(heroNew), __HERO_SEASON__: JSON.stringify(heroSeason),
      __EN_REV__: JSON.stringify(enRev), __BANK_REV__: JSON.stringify(bankRev), __ART_REV__: JSON.stringify(artRev) },
    // Three.js goes into a chunk of its own: with the game's code in one file that file neared the limit of 1 MB a
    // file (tools/dist-size.mjs), and the library changes far less often than the game - an update of the game leaves
    // its chunk in the cache of the phone.
    build: {
      target: 'es2022', chunkSizeWarningLimit: 1200,
      // A next world's chunk lies in its own folder, code/<id>/ (tools/vite-worlds.mjs `worldChunkFile`): downloaded with
      // the world, not precached with the core (decision of 2026-11-24, «вариант Б»).
      rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]/ }] }, chunkFileNames: worldChunkFile(next) } },
    },
    plugins: [
      ...(mode === PROBE_MODE ? [probeFiles()] : []),
      worldFiles(apart, extraFiles(next)),
      // After the plugin above: the lists are made of the files it emits and of the ones under public/.
      list,
      packs,
      VitePWA({
        // A new version is taken at the next launch, never in the middle of a game (TECH-13): the new worker installs and
        // waits (registerType 'prompt', skipWaiting: false). It takes over when every page of the game is closed, or
        // earlier from the start screen before "Play": src/core/update.ts sends it SKIP_WAITING (the listener workbox
        // writes into sw.js) when no other page of the game answers, and reloads the page once. clientsClaim: true lets
        // the very first worker take the page that installed it, without that the offline walkthrough would wait for a
        // controller. tools/update.mjs (the step "update" of npm run e2e) checks it.
        registerType: 'prompt',
        includeAssets: ['icon.svg'],
        // Every file type the game page requests must be listed here, or the installed game breaks without network.
        // The set is measured, not guessed: it is the types requested during the walkthroughs of `npm run e2e`
        // (js, css, html, glb, mp3, svg, png, webp — the models reference external webp textures), and the
        // desktop walkthrough of that command is played offline, so a missing type fails it. The largest file is
        // under 1 MB (tools/assets.test.mjs holds the models to that); a file above the limit here would be left out
        // of the cache with only a build warning.
        // The bank of the old game's clips (public/bank/, tools/import_old_voice.py) is not part of the first load (R37):
        // a clip of it is fetched when first played, never with the installation, and kept from then on (the cache
        // "bank": the first answer in full is kept, later plays and plays without network are served from it, the byte
        // ranges the player asks for cut from it). src/core/voice.ts `sayBank` downloads it in full before it plays and,
        // without network, asks this cache first: a clip not kept yet gives way to the general question, no request leaves.
        // The English clips (public/en/, src/core/voice-en.ts) are a lazy bank too, the same way, in the cache "en".
        // A clip of either is asked for at <folder>/<name>.mp3?h=<revision of its bytes> (tools/clip-revisions.mjs): a clip
        // recorded anew is a new address, fetched once; without network the page plays the one kept at an older address.
        // A next world (TECH-09) is not part of the first load either: its folders are left out of the list, the list of
        // its files (worlds.json) is added to it, and its files are kept in the cache "worlds" - the first answer in
        // full, as for the bank; the game's download in the background fills the same cache under the same addresses.
        // A pack (the logic tasks) the same way, with its own list (packs.json) and its own cache "packs".
        // The pictures (public/art/, src/core/art.ts) are a lazy bank the same way: out of the list, fetched when first shown,
        // kept in the cache "art" at <art>/<name>.webp?h=<revision>.
        // Pip's model (models/pip/) is lazy too: out of the list, kept in the cache "pip-<revision>" (see above).
        // The new heroine (models/hero-new/, ?hero=new) is lazy too: out of the list, kept in the cache "hero-new-<revision>".
        workbox: { globPatterns: ['**/*.{js,css,html,glb,mp3,svg,png,webp,woff2}'], globIgnores: ['bank/**', 'en/**', `${ART_BANK}/**`, 'models/pip/**', 'models/hero-new/**', 'models/hero-season/**', ...worldGlobs(apart)], maximumFileSizeToCacheInBytes: 4_000_000,
          clientsClaim: true, skipWaiting: false,
          manifestTransforms: [list.api.precache, packs.api.precache],
          runtimeCaching: [{
            urlPattern: clipRoute('bank'), handler: 'CacheFirst',
            options: { cacheName: 'bank', cacheableResponse: { statuses: [200] }, rangeRequests: true, expiration: { maxEntries: 400 } },
          }, {
            // The English clips (public/en/, src/core/voice-en.ts, Season 2): a lazy bank of their own, as the bank above.
            urlPattern: clipRoute('en'), handler: 'CacheFirst',
            options: { cacheName: 'en', cacheableResponse: { statuses: [200] }, rangeRequests: true, expiration: { maxEntries: 600 } },
          }, {
            // The pictures (public/art/, src/core/art.ts): a lazy bank of pictures, as the clips above.
            urlPattern: artRoute(), handler: 'CacheFirst',
            options: { cacheName: ART_BANK, cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 300 } },
          }, {
            // Pip's model and its texture, at their plain addresses (a request with ?v=, src/game/pip-load.ts, goes past
            // this route to the network). The name is the one the page writes: src/game/pip-load.ts `pipCache`.
            urlPattern: PIP_ROUTE, handler: 'CacheFirst',
            options: { cacheName: pipCache(pipRev), cacheableResponse: { statuses: [200] } },
          }, {
            // The new heroine's model, its texture and the shop's pictures of her wear, the same way as Pip's: the page
            // fills this very cache (src/game/hero-new-load.ts `heroNewCache`) with its own download (?v=, past the route).
            urlPattern: HERO_NEW_ROUTE, handler: 'CacheFirst',
            options: { cacheName: heroNewCache(heroNew.rev), cacheableResponse: { statuses: [200] } },
          }, {
            // Her season wear, a folder of its own, the same way (src/game/hero-new-load.ts `heroSeasonCache`).
            urlPattern: HERO_SEASON_ROUTE, handler: 'CacheFirst',
            options: { cacheName: heroSeasonCache(heroSeason.rev), cacheableResponse: { statuses: [200] } },
          }, ...(route ? [{
            urlPattern: route, handler: 'CacheFirst' as const,
            options: { cacheName: WORLDS_CACHE, cacheableResponse: { statuses: [200] }, rangeRequests: true },
          }] : []), ...(packRoute ? [{
            // A pack's code and clips at their plain addresses, into the cache packs.json names (the game's download
            // fills the same one): the chunk imported and a clip played are answered from it without network.
            urlPattern: packRoute, handler: 'CacheFirst' as const,
            options: { cacheName: PACKS_CACHE, cacheableResponse: { statuses: [200] }, rangeRequests: true },
          }] : [])] },
        manifest: {
          name: 'Академія чарівних світів',
          short_name: 'Академія',
          lang: 'uk',
          display: 'fullscreen',
          orientation: 'landscape',
          background_color: '#bfe6ff',
          theme_color: '#8fd0ff',
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
          ],
        },
      }),
    ],
  };
});
