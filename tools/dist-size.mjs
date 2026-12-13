// The size budget of the build (docs/15-tech.md, "Бюджет" and TECH-09), counted per part of the build (tools/world-files.mjs).
// The first load is the core with the first world (the service worker caches it with the installation): the game - code
// and models - at most 13.5 MB (12 until 2026-12-12, 12.5 for a while on 2026-11-24, see MAX_DIST), the recorded voice (dist/voice/) at most 5 MB of its own (decision 2026-11-16: the voice
// must not crowd out the worlds, nor they the voice; 4 MB raised to 5 on 2026-11-18 for the cat's lines of stage 4). Every next world (decision Q14) has a budget of its own: at most
// 8 MB of models, story frames and code (dist/models/<id>/, dist/story/<id>/, dist/code/<id>/: its chunk, loaded as she
// enters it) and 3 MB of voice (dist/voice/<id>/).
// One file is at most 1 MB, whatever it belongs to.
// The English clips (dist/en/, Season 2, src/core/voice-en.ts) are a lazy bank: out of the first load and its limits,
// never precached, with a limit of their own of 3 MB, as the voice of a world.
// The pictures (dist/art/: the funny word problems' pictures and the book's, src/core/art.ts) are a lazy bank of pictures:
// out of the first load, never precached, a limit of their own of 3 MB, and 120 KB a picture.
// Pip's model (dist/models/pip/, Season 2, src/game/pip-load.ts) is lazy as well (decision of 2026-11-28): out of the
// first load, never precached, brought in the background once the first world is finished, with a limit of 0.5 MB.
// tools/e2e.mjs runs this after every build it plays.
// tools/assets.mjs keeps the models within their share of it; this checks what is really shipped, code included.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ART, CORE, EN, HERO_SEASON, PACK_IDS, PIP, groupOf, isArt, isEn, isGrandpa, isHeroNew, isHeroSeason, isPip, isVoice, worldGroup, worldOf } from './world-files.mjs';

/**
 * Bytes, as in docs/15-tech.md (13.5 MB and 1 MB, decimal - the same unit as tools/assets.mjs). It was 12.5 MB for a while
 * on 2026-11-24 (the lead's decision on the customer's charge: «Если понадобится поднять предел или считать вес
 * по-другому — прими самостоятельное решение»), while the code of every world - its JS chunk, with its lines - was
 * part of the installation; back to 12 MB once a next world's code is loaded as she enters it, out of the precache and
 * within the world's own budget (code/<id>/, src/worlds/index.ts).
 * 13.5 MB since 2026-12-12, the customer's word «1 - а» to «Поднимаем предел до 13,5 МБ?»: the new heroine becomes the
 * only one and part of the installation (her model, texture and shop pictures, about 2.5 MB), the old one leaves the
 * build (about 1.05 MB) - the core comes to about 13.2 MB. She cannot be split into packs like code.
 */
export const MAX_DIST = 13_500_000;
export const MAX_DIST_FILE = 1_000_000;
/**
 * The recorded voice of the first load: the clips under dist/voice/, a budget of its own (4 -> 5 MB 2026-11-18, 5 -> 6 MB
 * the customer's word of 2026-11-21: the cauldron, the treats, the trade and the puzzle speak in the installation;
 * 6 -> 7 MB the customer's word of 2026-11-27: the questions and hints of the tasks in breadth, in the characters'
 * voices too, came to 6.02 MB with 23 of their 37 clips recorded; 7 -> 8 MB the customer's word of 2026-11-28: Pip and the
 * explorer's key together came to 7.002 MB, with the cauldron and the garden still to speak; 8 -> 9 MB the customer's word
 * of 2026-12-03: 7.97 MB with step 3 of season 2, and the first world's new episodes speak in the core; 9 -> 9.2 MB the
 * customer's word of 2026-12-11 «Поднять до 9,2 МБ»: the board's homework came to 8.91 MB, and the residents of the
 * first world ask their own stories in their voices).
 */
export const MAX_VOICE = 9_200_000;
/** A next world: its models, story frames and code together, and its voice apart (TECH-09). */
export const MAX_WORLD = 8_000_000;
export const MAX_WORLD_VOICE = 3_000_000;
/** The English clips (dist/en/): out of the first load, a limit of their own, as the voice of a world. */
export const MAX_EN = 3_000_000;
/**
 * The pictures (dist/art/): out of the first load, a limit of their own (the lead, 2026-12-10: 3 MB for the pictures of
 * the funny word problems and of the book together, raised only when they do not fit), and one picture at most 120 KB.
 */
export const MAX_ART = 3_000_000;
export const MAX_ART_FILE = 120_000;
/**
 * Pip's model (dist/models/pip/: his .glb and its texture, ~0.34 MB shipped as Meshy made it): out of the first load
 * (decision of 2026-11-28, variant (а)), a limit of its own. tools/assets.mjs holds public/models/pip/ to it too.
 */
export const MAX_PIP = 1_100_000;
/**
 * One file of the heroine's folder (dist/models/hero-new/), bytes, above MAX_DIST_FILE (the lead, 2026-12-11, variant
 * (а)): one skinned mesh with every dress and hairdo, swapped by index. Every other file keeps MAX_DIST_FILE. Her folder
 * is part of the core and of the installation since she is the only heroine (2026-12-12, MAX_DIST); before that it
 * was a lazy folder with a limit of its own of 2.5 MB.
 */
export const MAX_HERO_NEW_FILE = 2_200_000;
/**
 * Her season's wear (dist/models/hero-season/: one .glb and its texture): a lazy folder of its own beside hers, out of
 * the first load and never precached, with limits of its own (the lead, 2026-12-11: "Держи hero-season в своей папке
 * со своим пределом 1,3 / 1,5 МБ ... Поднимать MAX_HERO_NEW не будем"). tools/assets.mjs holds public/models/hero-season/ to them too.
 */
export const MAX_HERO_SEASON = 1_500_000;
export const MAX_HERO_SEASON_FILE = 1_300_000;
/**
 * Pip's grandpa and his airship in that folder (Season 2, step 3, WORLD-28): the lead's decision of 2026-12-02 - one
 * lazy folder with Pip (one revision, one cache, one route), the folder's limit raised for them, and their own share
 * held to this, said apart in the summary so it does not melt into the folder's.
 */
export const MAX_GRANDPA = 600_000;
/**
 * A pack (tools/world-files.mjs PACKS: the logic tasks, LEARN-33; the customer's word of 2026-12-01: «ядро — подгружать
 * отдельно»): out of the first load, with limits of its own - its code (dist/code/<id>/: one chunk with its styles and
 * texts) and its voice (dist/voice/<id>/).
 */
export const MAX_PACK = 200_000;
export const MAX_PACK_VOICE = 1_000_000;
/**
 * The voice of the pack of the seasons (dist/voice/seasons/, WORLD-31): a limit of its own above MAX_PACK_VOICE (the
 * lead's decision of 2026-12-13): the pack is out of the installation and of the first load, and its requests grow to
 * about 130 lines (≈ 3 MB), as much as a world's voice (MAX_WORLD_VOICE). The other packs keep MAX_PACK_VOICE.
 */
export const MAX_SEASONS_VOICE = 3_200_000;
/** The frames of a pack's scene (dist/story/<id>/: the prologue «Ліра», 2026-12-12), as a world's: at most 1 MB. */
export const MAX_PACK_STORY = 1_000_000;

/** The worlds of the game as the sources name them: one folder per world. */
const WORLDS_SRC = fileURLToPath(new URL('../src/worlds', import.meta.url));

/** Every file under `dir` with its size, the heaviest first. */
export function distFiles(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile())
    .map((e) => { const path = join(e.parentPath, e.name); return { path: path.slice(dir.length + 1).split('\\').join('/'), size: statSync(path).size }; })
    .sort((a, b) => b.size - a.size || (a.path < b.path ? -1 : 1));
}

/**
 * The worlds of the source tree, read as text (no TypeScript is run): { first, worlds }. `first` is the world the
 * published game plays - DEFAULT_WORLD of src/worlds/index.ts; `worlds` are the next ones - the other folders of
 * src/worlds/, sorted. Throws when index.ts does not name the first world: every world would count as a next one.
 */
export function sourceWorlds(dir = WORLDS_SRC) {
  const first = /\bDEFAULT_WORLD\b[^=\n]*=\s*['"]([^'"]+)['"]/.exec(readFileSync(join(dir, 'index.ts'), 'utf8'))?.[1];
  if (!first) throw new Error(`${join(dir, 'index.ts')} does not name the first world (DEFAULT_WORLD = '<id>')`);
  const worlds = readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).filter((id) => id !== first).sort();
  return { first, worlds };
}

/**
 * The worlds of the installation besides the first one, read as text from src/worlds/index.ts: the ids of
 * `INSTALLED = [DEFAULT_WORLD, 'hub', ...]` (WORLD-01: the hub is part of the installation). Their files are the core's:
 * precached with it and measured with it, never downloaded as a next world. [] when index.ts lists none.
 */
export function installedWorlds(dir = WORLDS_SRC) {
  const list = /\bINSTALLED\b[^=\n]*=\s*\[([^\]]*)\]/.exec(readFileSync(join(dir, 'index.ts'), 'utf8'))?.[1] ?? '';
  return [...list.matchAll(/['"]([^'"]+)['"]/g)].map((m) => m[1]);
}

const sum = (files) => files.reduce((s, f) => s + f.size, 0);

/**
 * Checks dist/ against the budget. Returns { total, voice, en, pip, files, heaviest, problems, first, worlds }.
 * `total` is the game of the core and the first world - without the voice and the next worlds; `voice` their
 * clips under voice/; `en` the English clips under en/; `art` the pictures under art/; `pip` Pip's model under models/pip/; `files` counts every file. `worlds` holds one entry per next world,
 * { id, total, voice, files }: its models and story frames, its voice, the number of its files. problems is empty
 * when everything fits. An empty or missing folder is a problem too: there is nothing to measure.
 * `layout` names the worlds and their limits: { worlds, first, maxWorld, maxWorldVoice }. `worlds` are the ids of the
 * next worlds (the first one, if listed, is not a next world); left out, both come from the sources (`sourceWorlds`).
 */
export function checkDistSize(dir, maxTotal = MAX_DIST, maxFile = MAX_DIST_FILE, maxVoice = MAX_VOICE, layout = {}) {
  const { maxWorld = MAX_WORLD, maxWorldVoice = MAX_WORLD_VOICE, maxEn = MAX_EN, maxArt = MAX_ART, maxArtFile = MAX_ART_FILE, maxPip = MAX_PIP, maxHeroNewFile = MAX_HERO_NEW_FILE, maxHeroSeason = MAX_HERO_SEASON, maxHeroSeasonFile = MAX_HERO_SEASON_FILE, maxGrandpa = MAX_GRANDPA, maxPack = MAX_PACK, maxPackVoice = MAX_PACK_VOICE, maxSeasonsVoice = MAX_SEASONS_VOICE, maxPackStory = MAX_PACK_STORY } = layout;
  // the packs of the build (`layout.packs`: their ids; left out - the ones the tools name)
  const packs = [...new Set(layout.packs ?? PACK_IDS)];
  const { first, worlds: listed } = layout.worlds ? { first: layout.first ?? null, worlds: layout.worlds }
    : (({ first: f, worlds: w }, inst) => ({ first: f, worlds: w.filter((id) => !inst.includes(id)) }))(sourceWorlds(), installedWorlds());
  const next = [...new Set(listed)].filter((id) => id !== first);
  let files;
  try { files = distFiles(dir); } catch (e) { return { total: 0, voice: 0, en: 0, art: 0, pip: 0, files: 0, heaviest: null, problems: [`cannot read ${dir}: ${e.message}`], first, worlds: [], packs: [] }; }
  // a pack keeps its files as a next world does: a group of its own, out of the core's
  const of = (group) => files.filter((f) => groupOf(f.path, [...next, ...packs]) === group);
  const core = of(CORE), game = core.filter((f) => !isVoice(f.path)), clips = core.filter((f) => isVoice(f.path));
  const english = of(EN), en = sum(english), bird = of(PIP), pip = sum(bird);
  const pictures = of(ART), art = sum(pictures);
  const wear = of(HERO_SEASON), heroSeason = sum(wear);
  const total = sum(game), voice = sum(clips);
  const parts = next.map((id) => {
    const own = of(worldGroup(id));
    return { id, game: own.filter((f) => !isVoice(f.path)), clips: own.filter((f) => isVoice(f.path)), files: own.length };
  });
  const fileMax = (path) => (isHeroNew(path) ? maxHeroNewFile : isHeroSeason(path) ? maxHeroSeasonFile : maxFile);
  const problems = files.filter((f) => f.size > fileMax(f.path)).map((f) => `${f.path}: ${f.size} bytes, the limit for one file is ${fileMax(f.path)}`);
  // The group is named once the build holds more than one: without files of next worlds the first load is all of dist/.
  const apart = parts.filter((w) => w.files).map((w) => w.id).join(', ');
  const firstLoad = apart ? `the core and the first world (dist/ without voice/ and the worlds ${apart})` : 'dist/ without voice/';
  const firstVoice = apart ? `the voice of the core and the first world (dist/voice/ without the worlds ${apart})` : 'dist/voice/';
  if (total > maxTotal) problems.push(`${firstLoad}: ${total} bytes in ${game.length} files, the limit is ${maxTotal}`);
  if (voice > maxVoice) problems.push(`${firstVoice}: ${voice} bytes in ${clips.length} files, the limit is ${maxVoice}`);
  for (const w of parts) {
    if (sum(w.game) > maxWorld) problems.push(`the world ${w.id} (models/${w.id}/, story/${w.id}/ and code/${w.id}/): ${sum(w.game)} bytes in ${w.game.length} files, the limit is ${maxWorld}`);
    if (sum(w.clips) > maxWorldVoice) problems.push(`the voice of the world ${w.id} (voice/${w.id}/): ${sum(w.clips)} bytes in ${w.clips.length} files, the limit is ${maxWorldVoice}`);
  }
  const isStory = (path) => path.startsWith('story/');
  const packParts = packs.map((id) => { const own = of(worldGroup(id)); return { id, game: own.filter((f) => !isVoice(f.path) && !isStory(f.path)), clips: own.filter((f) => isVoice(f.path)), story: own.filter((f) => isStory(f.path)), files: own.length }; });
  for (const p of packParts) {
    if (sum(p.game) > maxPack) problems.push(`the pack ${p.id} (code/${p.id}/): ${sum(p.game)} bytes in ${p.game.length} files, the limit is ${maxPack}`);
    if (sum(p.story) > maxPackStory) problems.push(`the frames of the pack ${p.id} (story/${p.id}/): ${sum(p.story)} bytes in ${p.story.length} files, the limit is ${maxPackStory}`);
    const voiceLimit = p.id === 'seasons' ? maxSeasonsVoice : maxPackVoice;
    if (sum(p.clips) > voiceLimit) problems.push(`the voice of the pack ${p.id} (voice/${p.id}/): ${sum(p.clips)} bytes in ${p.clips.length} files, the limit is ${voiceLimit}`);
  }
  if (art > maxArt) problems.push(`the pictures (art/): ${art} bytes in ${pictures.length} files, the limit is ${maxArt}`);
  for (const f of pictures.filter((x) => x.size > maxArtFile)) problems.push(`${f.path}: ${f.size} bytes, the limit for one picture is ${maxArtFile}`);
  if (en > maxEn) problems.push(`the English clips (en/): ${en} bytes in ${english.length} files, the limit is ${maxEn}`);
  if (pip > maxPip) problems.push(`Pip's model (models/pip/): ${pip} bytes in ${bird.length} files, the limit is ${maxPip}`);
  if (heroSeason > maxHeroSeason) problems.push(`the new heroine's season wear (models/hero-season/): ${heroSeason} bytes in ${wear.length} files, the limit is ${maxHeroSeason}`);
  const old = bird.filter((f) => isGrandpa(f.path)), grandpa = sum(old);
  if (grandpa > maxGrandpa) problems.push(`Pip's grandpa and his airship (models/pip/): ${grandpa} bytes in ${old.length} files, the limit is ${maxGrandpa}`);
  if (!files.length) problems.push(`${dir} holds no files`);
  // A lazy group is out of the limits of the first load only while the installation does not download it.
  const sw = join(dir, 'sw.js');
  const precached = existsSync(sw) ? [...readFileSync(sw, 'utf8').matchAll(/url:\s*"([^"]+)"/g)].map((m) => m[1]) : [];
  const enCached = precached.filter((url) => isEn(url)).length;
  if (enCached) problems.push(`sw.js precaches ${enCached} files of en/: the English clips are not part of the first load (vite.config.ts globIgnores)`);
  const artCached = precached.filter((url) => isArt(url)).length;
  if (artCached) problems.push(`sw.js precaches ${artCached} files of art/: the pictures are not part of the first load (vite.config.ts globIgnores)`);
  const pipCached = precached.filter((url) => isPip(url)).length;
  if (pipCached) problems.push(`sw.js precaches ${pipCached} files of models/pip/: Pip's model is not part of the first load (vite.config.ts globIgnores)`);
  // The heroine is the other way round: part of the installation, so that the game starts without network.
  const herOwn = files.filter((f) => isHeroNew(f.path)).map((f) => f.path);
  const herMissing = existsSync(sw) ? herOwn.filter((p) => !precached.includes(p)) : [];
  if (herMissing.length) problems.push(`sw.js does not precache ${herMissing.length} files of models/hero-new/ (${herMissing.slice(0, 3).join(', ')}): the heroine is part of the first load, without her the game does not start offline`);
  const wearCached = precached.filter((url) => isHeroSeason(url)).length;
  if (wearCached) problems.push(`sw.js precaches ${wearCached} files of models/hero-season/: her season wear is not part of the first load (vite.config.ts globIgnores)`);
  // The same for a next world (TECH-09): it has a budget of its own only while the installation does not download it
  // (the game brings it later, src/core/worldcache.ts).
  for (const id of next) {
    const own = precached.filter((url) => worldOf(url, [id]) === id).length;
    if (own) problems.push(`sw.js precaches ${own} files of the world ${id}: a next world is not part of the first load (vite.config.ts globIgnores)`);
  }
  // The same for a pack: it has limits of its own only while the installation does not download it.
  for (const id of packs) {
    const own = precached.filter((url) => worldOf(url, [id]) === id).length;
    if (own) problems.push(`sw.js precaches ${own} files of the pack ${id}: a pack is not part of the first load (vite.config.ts globIgnores)`);
  }
  for (const p of packListProblems(dir, packParts.map((x) => ({ id: x.id, files: [...x.game, ...x.story, ...x.clips].map((f) => f.path) })))) problems.push(p);
  const worlds = parts.map((w) => ({ id: w.id, total: sum(w.game), voice: sum(w.clips), files: w.files }));
  return { total, voice, en, art, pip, grandpa, files: files.length, heaviest: files[0] ?? null, problems, first, worlds,
    packs: packParts.map((p) => ({ id: p.id, total: sum(p.game), voice: sum(p.clips), files: p.files })) };
}

/**
 * A pack is no world (tools/world-files.mjs PACKS): the build's list of the worlds (worlds.json) never names one - what
 * reads that list (the arches of the hub, the checks of tools/worlds.mjs, the game's download of the next world) takes
 * every entry for a world - and the list of the packs (packs.json, tools/vite-worlds.mjs) names every file the build
 * holds of a pack and nothing else, in a cache that is not the worlds': the game brings a pack by that list alone.
 * `packs`: [{ id, files: <its paths in the build> }]. Returns the problems.
 */
export function packListProblems(dir, packs) {
  const read = (name) => { try { return JSON.parse(readFileSync(join(dir, name), 'utf8')); } catch { return null; } };
  const worlds = read('worlds.json'), list = read('packs.json'), out = [];
  for (const { id, files } of packs) {
    if (worlds?.worlds?.[id]) out.push(`worlds.json lists the pack ${id} among the next worlds: a pack has a list of its own (packs.json) and a cache of its own`);
    const have = [...files].sort(), listed = (list?.packs?.[id]?.files ?? []).map((f) => f.url).sort();
    if (JSON.stringify(have) !== JSON.stringify(listed)) {
      const only = (a, b) => a.filter((f) => !b.includes(f)).join(', ') || 'none';
      out.push(`packs.json lists ${listed.length} file(s) of the pack ${id}, the build holds ${have.length} (not listed: ${only(have, listed)}; listed and not there: ${only(listed, have)}): the game brings the pack by that list`);
    }
  }
  if (list && list.cache === (worlds?.cache ?? 'worlds')) out.push(`packs.json names the cache "${list.cache}", the cache of the worlds: the packs are kept in a cache of their own`);
  return out;
}

const mb = (bytes) => (bytes / 1e6).toFixed(2);

/**
 * The result of `checkDistSize` as one line for the step "dist size" of tools/e2e.mjs: the game and the voice of the
 * core with the first world, the same of every next world, the number of files and the heaviest one.
 */
export function sizeSummary(r) {
  const parts = [`the core and the first world${r.first ? ` (${r.first})` : ''}: ${mb(r.total)} MB of the game and ${mb(r.voice)} MB of voice`];
  for (const w of r.worlds ?? []) parts.push(`the world ${w.id}: ${mb(w.total)} MB of models, frames and code and ${mb(w.voice)} MB of voice`);
  for (const p of (r.packs ?? []).filter((x) => x.files)) parts.push(`the pack ${p.id}: ${mb(p.total)} MB of code and ${mb(p.voice)} MB of voice`);
  if (r.art) parts.push(`the pictures: ${mb(r.art)} MB`);
  if (r.pip) parts.push(`Pip's folder: ${mb(r.pip)} MB, of it his grandpa and the airship ${mb(r.grandpa ?? 0)} MB`);
  parts.push(`${r.files} files`);
  if (r.heaviest) parts.push(`the heaviest: ${r.heaviest.path}, ${mb(r.heaviest.size)} MB`);
  return parts.join('; ');
}
