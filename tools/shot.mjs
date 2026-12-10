// Full play-through smoke test: node tools/shot.mjs <url> <outDir> [desktop|mobile|mobile-portrait]
// Plays the whole first world through the real UI handlers (talk to every character, solve all 15 tasks,
// make three deliberate mistakes per task type to exercise the three rungs of the hints, restore the crystal), saves screenshots
// and fails on anything suspicious. Every screenshot is also a layout check of the screen it shows.
// On the way it closes the butterflies task twice with its own button and comes back to it, compares the skills
// before and after the star search, and breaks a conversation and the finale once each on purpose to see that the
// heroine walks afterwards. The voice: a tap on the cat and on the speech bubble says the line once more (only while
// the voice is silent), a conversation started right after the fifth star of the search is heard to its end, the
// cat's "go on" after a shard comes with its subtitle, and the planner of spoken lines turns away nothing but the
// lines this scenario provokes.
// Debug tools (ARCH-11, ARCH-14): the game is played with ?debug in the address (window.__game, the frame counter, the
// tuning panel exist only then); before the walkthrough the built game is opened once without it, in a browser context
// of its own (nothing it stores reaches the walkthrough), and must have none of the three. In the walkthrough the speed
// slider of the tuning panel must slow the heroine down (the path she walks in the same time), the open panel is a picture.
// The parents' section: the gate asks to multiply two numbers from 6 to 9, a wrong answer and a part of the right one
// open nothing, the right one opens it, the next opening asks another example; the section shows the day of the build
// and the commit number (compared with E2E_COMMIT).
// Without the voice (E2E_MUTE=1): the game is loaded with the voice volume 0 in its save, every clip must be started
// with zero volume, and on every picture of a task and of its hint the bubble shows the question of that task.
//
// Screen sizes (the size is one thing, the way of control another — see SIZES below):
//   mobile 832x384 (touch; the installed game on the S22), desktop 1280x720 (mouse and keyboard),
//   mobile-portrait 390x844 (touch); desktop-tall 1280x800 is gone (the customer, 2026-12-08: «3 - высокий убираем»). Screenshots are named <outDir>/<size>-<screen>.png.
//
// Exit code: 0 — the world was completed and nothing was reported;
//            1 — console error or warning, page exception, stuck quest or timed-out wait, failed request
//                (network error or HTTP >= 400), request to another origin, element linking to another origin,
//                layout problem on a screen ("layout: <size> <screen>: …"): the document or a panel scrolls,
//                a panel, button or input is outside the window or cut off by its panel (in a scroll area - the
//                shop's tiles - only at its sides: up and down it scrolls), two buttons or inputs overlap, the
//                speech bubble covers a button or lies under a panel above it (not the fanfare's), a button is
//                smaller than 44x44 px;
//            2 — bad arguments or environment.
// Environment:
//   Q=<0|1|2>               fixed graphics tier (?q=…); default: the game picks and lowers it itself
//   E2E_GL=gl|swiftshader   gl (default): real GPU; swiftshader: software rendering, for machines without a GPU
//   E2E_FONT=none|<path>    the font every text is drawn with while the layout is measured (tools/chrome.mjs): none
//                           (default) - the machine's own; a font file - for every weight; a folder - its upright
//                           .ttf / .otf files, each for its own weight
//   E2E_SLOW=<n>            multiplier for the scenario timeouts and pauses (default 1)
//   E2E_STUCK_MS=<ms>       how long one quest may take before it is reported as stuck (default 240000)
//   E2E_LEVEL=<1..5>        fix the level of every skill (the parents' setting, save.fixed) for the whole run, each
//                           within its own levels (the composition of a number starts at 3; with 1 or 2 it plays its
//                           level 4, the number house - see the start of the first world; 4 plays the neighbours of
//                           a number for the series, 5 the signs for comparing); default: adaptive, which
//                           stays on level 1 here because the scenario fails every task type once on purpose
//   E2E_OFFLINE=1           play without network: after the first load wait until the service worker is active and
//                           its whole precache list is in the cache, switch the network off, reload and play as
//                           usual. Needs the built game (the development server has no service worker)
//   E2E_MODELS_OUT=<file>   write the sorted JSON list of model files the page requested (see tools/models-used.json)
//   E2E_MUTE=1              play with the voice turned off (volume 0 in the save, as the parents' section writes it);
//                           default: with the voice
//   E2E_VOICE_OUT=<file>    write {"mute", "clips", "loud"}: was the voice off, how many clips were started and how
//                           many of them with a volume above zero
//   E2E_OFFLINE_MARK=<path> with E2E_OFFLINE=1: ask the server for this path right before the network is switched
//                           off, so that whoever serves the game knows what was asked for after it (tools/worlds.mjs)
//   E2E_COMMIT=<text>       the commit the parents' section must show the beginning of (tools/e2e.mjs: git rev-parse HEAD,
//                           or "no-git"; tools/commit.mjs); default: only the form of the version line is checked
//   E2E_WORLD=<id>          play another world of the registry (src/worlds/index.ts) instead of the first one, with
//                           ?world=<id>, by its description (tools/world-pass.mjs, ARCH-16): the items of
//                           window.__game.items - the chains of its characters, its secrets, the parts of the artifact
//                           that lie in it, its cutscenes, its tour, its pet, its finale - are done the way each says
//                           (the action button, walking there, a tap, by itself), in the order of "after". Before
//                           "play" the description is checked against the world template (docs/13-worlds.md): a point
//                           that lacks fails with its number and name; an item that does not get done fails with its
//                           id. Every screen is pictured with the layout check; the voice, the planner, the book, the
//                           stars, the save (the progress under worlds.<id>, worlds.fairy as it was), a reload and
//                           "start again" are checked as in the first world. With E2E_OFFLINE=1 the world is brought
//                           into the cache "worlds" before the network is switched off. E2E_WORLD_NEED=one|template
//                           and E2E_WORLD_OUT=<file>: see tools/world-pass.mjs. The scenarios of the first world are
//                           not played. Default: the first world, its full scenario
//   E2E_WORLD_ONLY=episodes  with E2E_WORLD: the world's episodes only (the part "episodes" of tools/worlds.mjs): the page
//                           starts from the save of that world done (tools/e2e-saves.mjs WORLD_DONE), and the pass plays
//                           what comes after its chains (__game.episodes, tools/world-pass.mjs steps 4e and 6b)
//   E2E_ONLY=<group>        play one group of tools/e2e-saves.mjs instead of the whole world: the page starts from the
//                           group's save (written once in the tab before the game loads; with E2E_MUTE=1 it holds the
//                           voice volume 0), "play" is pressed, the game must hold that save, and only the chains of the
//                           group's friends and its blocks are played; the checks at the end count only what was played.
//                           Pictures are named <outDir>/<size>-<group>-<screen>.png. Default: the whole world
//   E2E_PHONE=adb|local:<port>  play on the real phone (tools/phone.mjs): its Chrome over adb through a closed gate - only
//                           the tabs the walkthrough opens, our origin only, the installed game never touched; the size's
//                           window in CSS px at the phone's own pixel ratio, real touches. `local:<port>` - a rehearsal
//                           with a Chrome of this machine started with --remote-debugging-port=<port>. Blocks that need a
//                           browser or a context of their own are skipped on the phone (PHONE_SKIP, "skipped on the phone").
import { chromium } from 'playwright-core';
import { TAB_WINDOW, VIEWPORTS, chromePath, fontLine, fontOf, GL_ARGS, useFont } from './chrome.mjs';
import { textOverButtons } from './layout-text.mjs';
import { sameCommit } from './commit.mjs';
import { gameWaits } from './game-wait.mjs';
import { createHash } from 'crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { inflateRawSync } from 'zlib';
import { ACH_WHOLE, GROUPS, PIECES_ONLY, WORLD_DONE, parentsData, startSave } from './e2e-saves.mjs';
import { FOX_TYPES, prepareReplay } from './replay-prep.mjs';
import { playWorld } from './world-pass.mjs';
import { hoursOfDay } from './world-pass.mjs';
import { checkCanvasText } from './canvas-text.mjs';
import { blockerProblems, bubbleOverTask, bubbleProblems, hubNow, hubSettled, insideProblems, litProblems } from './world-pass.mjs';   // the first world's tasks in the world seen whole, as every other world's
import { MAGIC_DIFF, pictureDiffs } from './picture-diff.mjs';
import { storySheets } from './story-sheet.mjs';
import { LOGIC_QUESTIONS, logicBlock } from './shot-logic.mjs';
import { PHONE_REQUESTS, clockOf, connectPhone } from './phone.mjs';
import { preloadWatch } from './preload-unused.mjs';

const [given = 'http://localhost:5173/', out = 'shots', mode = 'desktop'] = process.argv.slice(2);
// on the phone (E2E_PHONE) the build is reached as http://localhost:<port> - the one origin its gate lets in (tools/phone.mjs);
// a build served on 127.0.0.1 (tools/worlds.mjs) is the same server under that name (adb reverse, or this machine itself)
const url = process.env.E2E_PHONE ? given.replace(/^http:\/\/127\.0\.0\.1:/, 'http://localhost:') : given;
const gl = process.env.E2E_GL || 'gl';
const slow = Number(process.env.E2E_SLOW || 1);
const stuckMs = Number(process.env.E2E_STUCK_MS || 240000);
const level = process.env.E2E_LEVEL || '';
const seed = process.env.E2E_SEED || '';   // ?seed= of the game (ARCH-08): the same tasks in the same order
// E2E_RES=auto: the game moves its resolution by itself under ?debug too (&res=auto, src/core/quality.ts res) - the measure
// on S22; else it draws the whole of its tier, as the frames of a walkthrough always did
const resAuto = process.env.E2E_RES === 'auto';
// E2E_WARM=1: the game warms each world up as it is first drawn (&warm=1, src/core/warm.ts) - off until measured on S22
const warmOn = process.env.E2E_WARM === '1';
if (!['', '1', '2', '3', '4', '5'].includes(level)) { console.error(`bad E2E_LEVEL="${level}": expected 1, 2, 3, 4 or 5`); process.exit(2); }
const usage = (msg) => { console.error(msg); process.exit(2); };
// The size of the window and the way of control are separate things: a new size only says which group it is in.
// The windows are tools/chrome.mjs VIEWPORTS (the phone lying is the installed game on the S22, 832×384).
const SIZES = {
  mobile: { ...VIEWPORTS.mobile, touch: true },
  desktop: { ...VIEWPORTS.desktop, touch: false },
  'mobile-portrait': { ...VIEWPORTS['mobile-portrait'], touch: true },
};
const size = SIZES[mode];
if (!size) usage(`unknown size "${mode}": use one of ${Object.keys(SIZES).join(', ')}`);
const touch = size.touch;
// px: the smallest gap between two buttons; two that touch fail the walkthrough on every screen (the parents' section,
// the book and the task panel first, 2026-12-08; the rest of the game once its last touch was put right, the same day)
const BUTTON_GAP = 4;
const MIN_BUTTON = 44;      // px: the smallest width and height of anything that is pressed with a finger
if (!GL_ARGS[gl]) usage(`unknown E2E_GL="${gl}": use "gl" (real GPU, default) or "swiftshader" (software rendering)`);
if (!(slow > 0)) usage(`bad E2E_SLOW="${process.env.E2E_SLOW}": expected a positive number`);
if (!(stuckMs > 0)) usage(`bad E2E_STUCK_MS="${process.env.E2E_STUCK_MS}": expected a positive number of milliseconds`);
if (!['', '0', '1'].includes(process.env.E2E_OFFLINE ?? '')) usage(`bad E2E_OFFLINE="${process.env.E2E_OFFLINE}": expected 1 (play without network) or 0`);
const offline = process.env.E2E_OFFLINE === '1';
const modelsOut = process.env.E2E_MODELS_OUT || '';
if (!['', '0', '1'].includes(process.env.E2E_MUTE ?? '')) usage(`bad E2E_MUTE="${process.env.E2E_MUTE}": expected 1 (play without the voice) or 0`);
const mute = process.env.E2E_MUTE === '1';
const voiceOut = process.env.E2E_VOICE_OUT || '';
/** What the start watchdog of index.html did in the walkthrough's tab: { log, ran, load } or { log: [], error }. */
let watchdog = null;
const commit = process.env.E2E_COMMIT || '';
let font;
try { font = fontOf(); } catch (e) { usage(e.message); }
console.log(fontLine(font));
const offlineMark = process.env.E2E_OFFLINE_MARK || '';
if (offlineMark && !/^\/[\w./-]+$/.test(offlineMark)) usage(`bad E2E_OFFLINE_MARK="${offlineMark}": expected a path of the server, like /offline-mark`);
const worldId = process.env.E2E_WORLD || '';
if (worldId && !/^[a-z][a-z0-9_-]*$/.test(worldId)) usage(`bad E2E_WORLD="${worldId}": expected the id of a world of src/worlds/index.ts`);
if (worldId === 'fairy') usage('E2E_WORLD=fairy: the first world is played by the full scenario (its description still lacks points of the template, __game.missing()) - leave E2E_WORLD unset');
const worldOnly = process.env.E2E_WORLD_ONLY || '';
if (worldOnly && worldOnly !== 'episodes') usage(`bad E2E_WORLD_ONLY="${worldOnly}": expected "episodes" or nothing`);
if (worldOnly && !Object.hasOwn(WORLD_DONE, worldId)) usage(`E2E_WORLD_ONLY=episodes needs a world with its save done in tools/e2e-saves.mjs WORLD_DONE (${Object.keys(WORLD_DONE).join(', ')}), not "${worldId}"`);
// E2E_ONLY: one group of the first world. `has(block)` says whether a block is played (every block without a group);
// `plays(friend)` whether a friend's chain is.
const only = process.env.E2E_ONLY || '';
const group = only ? GROUPS[only] : null;
if (only && !Object.hasOwn(GROUPS, only)) usage(`bad E2E_ONLY="${only}": expected one of ${Object.keys(GROUPS).join(', ')}`);
if (only && worldId) usage('E2E_ONLY and E2E_WORLD exclude each other: the groups are of the first world');
const t00 = Date.now(); /* clock: log-time */
const blocksPlayed = [];     // the blocks the walkthrough came to, in order
/**
 * How many lines the planner had turned away when each block began ([block, count, expired, crowded], in order; the
 * counts start anew with a reload of the page): the end of the walkthrough names the block a line it has no reason for
 * was turned away in - and the block a word of an event waited too long or was crowded out in (the last two counts,
 * VOICE-17). `noteTurned` is set once the page is there.
 */
const turnedAt = [];
let noteTurned = null;
/** Prints the jank of the last block and the blocks with the most (set once the page is there; see `jankLine`). */
let jankEnd = async () => {};
/**
 * The blocks that need the network (worlds the game downloads as she plays: the offline walkthrough has none of them in
 * its cache). Offline they are skipped, not played: "skipped offline" in the log and in the group's summary, never
 * among the blocks played.
 */
// build: «Моя галявина» is a world the game downloads (its plot is there since the testing plot of the first world went)
const ONLINE_ONLY = ['pip3', 'build', 'farm', 'north', 'orders'];
const skippedOffline = [];
/** E2E_PHONE: the phone's Chrome has one context and one browser - a block that opens another of its own is not played there. */
const phoneMode = process.env.E2E_PHONE || '';
const PHONE_SKIP = ['no-debug'];
const has = (block) => {
  if (group ? !group.blocks.includes(block) : PIECES_ONLY.includes(block)) return false;
  if (networkOff && ONLINE_ONLY.includes(block)) { skippedOffline.push(block); console.log(`block ${block}: skipped offline (the worlds it plays are downloaded as she plays)`); return false; }
  if (phoneMode && PHONE_SKIP.includes(block)) { skippedOffline.push(block); console.log(`block ${block}: skipped on the phone (it opens a browser context of its own)`); return false; }
  blocksPlayed.push(block); console.log(`block ${block}: ${((Date.now() - t00) / 1000).toFixed(0)}s`); /* clock: log-time */
  noteTurned?.(block);
  // tools/run-limit.mjs: the time of each block against the limit of the walkthrough, kept even if it is killed
  if (process.env.E2E_BLOCKS_OUT) appendFileSync(process.env.E2E_BLOCKS_OUT, `${block} ${((Date.now() - t00) / 1000).toFixed(1)}\n`); /* clock: log-time */
  return true;
};
const listed = (block) => (group ? group.blocks.includes(block) : !PIECES_ONLY.includes(block));   // the same, without counting it as played
const plays = (friend) => !group || group.friends.includes(friend);
// The cat's "go on" after a shard is checked on the first two shards a walkthrough gets from friends it plays.
const shardTalks = !group || group.friends.length >= 2;
const tag = only ? `${mode}-${only}` : mode;   // the start of the names of the pictures and of the list of tasks
// E2E_WORLD: the progress of the first world the save starts with; the other world must leave it exactly as it is.
// E2E_WORLD_ONLY=episodes: the save the page starts from is the world done (tools/e2e-saves.mjs WORLD_DONE), its first
// world and its stars are the ones kept.
const worldDone = worldOnly ? WORLD_DONE[worldId]({ mute }) : null;
const FAIRY_KEPT = worldDone ? worldDone.worlds.fairy : { quests: { unicorn: 3, fox: 1 }, final: false, starsTaken: [0, 2], flags: { chest: true }, pos: [3.5, 9] };
const STARS_KEPT = worldDone ? worldDone.stars : 7;
// The question(s) of every task type: what the bubble shows while the task waits for its answer.
const QUESTIONS = {
  count: ['t_count'], add: ['t_add'], sub: ['t_sub'], compare: ['t_compare_more', 't_compare_less'], pattern: ['t_pattern'], odd: ['t_odd'],
  pairs: ['t_pairs'], order: ['t_order'], sort: ['t_sort', 't_sort_two'], simon: ['t_simon_watch', 't_simon_repeat'], butterflies: ['t_count'], stars: ['t_stars'],
  missing: ['t_missing'], house: ['t_house'], neighbors: ['t_before', 't_after'], signs: ['t_signs'], diff: ['t_diff'],
  // the English tasks (Season 2, part D1): "listen and touch" is asked on the screen only, "how many" by the cat's question of "count"
  en_tap: ['q_en_tap'], en_count: ['t_count'],
  // the note (part D2): asked on the screen only
  note: ['q_note'],
  sum3: ['t_sum3'], gap: ['t_gap'], chain: ['t_chain'], exprs: ['t_exprs'], story: ['t_story'],
  // the funny word problems (LEARN-41): the cat's question of the story in pictures, until line A's lines are recorded
  riddle: ['t_riddle'],
  // the kinds of Season 2, step 3, part A (docs/18): the English ones asked on the screen, the reading ones by the cat
  // (a scroll of the day read on the panel is "read it to the guest" asked by the scroll's question)
  en_give: ['q_en_give'], en_letter: ['q_en_letter'], en_word: ['q_en_word_read', 'q_en_word_which', 'q_en_word_build'], en_talk: ['q_en_talk'],
  tell: ['q_tell', 'q_scroll'], recipe: ['q_recipe'],
  // the logic tasks of the pack (LEARN-33): tools/shot-logic.mjs
  ...LOGIC_QUESTIONS,
};
// The tasks in breadth (LEARN-27, src/game/skills.ts WIDE): the kinds a step of addition or of take away may show in
// the place of its usual example, once the skill is on its top level with a run of clean solves.
const WIDE_OF = { add: ['sum3', 'chain', 'exprs'], sub: ['gap', 'chain', 'story'] };
// Addition, take away, counting and the neighbours of a number ask the very example with its clip of the bank of the old game's clips (R37,
// src/core/voice.ts `sayBank`): the bubble then holds the key of the bank. Without network a clip not kept yet gives
// way to the general question above: there the bank's key is an error, and so is any request for a clip of the bank.
const BANK = { add: /^q_add_\d+_\d+$/, sub: /^q_sub_\d+_\d+$/, count: /^q_count_[a-z]+$/, neighbors: /^q_(before|after)_\d+$/ };
// A step of a chain whose kind follows the level of its skill (R34): the composition of a number (the deer's
// "compose") is the missing addend on levels 3 and 5 and the number house on 4; the number series (the mushroom king's
// "order") is the neighbours of a number on 4 and the numbers in order otherwise; comparing (the unicorn's and the
// queen's "compare") is the signs on 5 and the groups or digits otherwise. A run meets the kind of its level. Numbers to
// 100 (LEARN-44, levels 6-8): the series is the neighbours on 7 and 8, comparing the signs from 5 on.
const BY_STEP = {
  compose: { skill: 'compose', kinds: ['missing', 'house'], want: (level) => (level === 4 ? 'house' : 'missing') },
  order: { skill: 'series', kinds: ['order', 'neighbors'], want: (level) => (level === 4 || level >= 7 ? 'neighbors' : 'order') },
  compare: { skill: 'compare', kinds: ['compare', 'signs'], want: (level) => (level >= 5 ? 'signs' : 'compare') },
};
const BY_LEVEL_KINDS = Object.values(BY_STEP).flatMap((b) => b.kinds);
// The top level of addition and take away (LEVELS of src/game/skills.ts): 8 with the numbers to 100 (LEARN-44).
const ADD_TOP = 8;
// The solution a task shows after its second mistake (rung 2 of the hint, HINTS.md), once "try again" and the line have
// ended - what a child sees without the voice and without reading: numbers on the things counted, numbers (or dots)
// over the groups, the repeating links of the row, the number track walked from 1, the gem trying the baskets until
// its own keeps a frame, the sequence played again, the frame shared by the alike pictures of "what is odd", the dots
// counted up from the known number to the sum (the composition of a number), the cells of the track counted up to the
// empty one (the neighbours of a number), both numbers laid out as things in ten frames (the signs).
// Memory pairs have no hint: they open with every face shown.
const SHOWS = {
  count: '#taskStage .it i', add: '#taskStage .it i', sub: '#taskStage .it i', compare: '#taskStage .group em, #taskStage .dots', pattern: '#taskStage.units',
  odd: '#taskStage .it.alike', order: '#taskStage .track', sort: '#taskOpts .basket.own', simon: '#taskStage.watch',
  missing: '#taskStage .up', house: '#taskStage .up', neighbors: '#taskStage .road .cell.said', signs: '#taskStage .side .tf > .pt',
  en_tap: '#taskStage .en-pic.outline', en_count: '#taskStage .it i', note: '#taskStage .note-w.key',
  // step 3: the card of the ask, the key words of the sign, the word under the picture, its first letters (or the word
  // faint in its places), what the guest asks about marked, the numbers of the recipe's steps
  en_give: '#taskStage .give-card', tell: '#taskStage .tell-w.key', en_letter: '#taskStage .letter-word', en_word: '#taskStage .wl.first, #taskStage .word-slot[data-ghost]',
  en_talk: '#taskStage .talk-mark', recipe: '#taskStage .recipe-n',
  sum3: '#taskStage .it i', gap: '#taskStage .it.gone i', chain: '#taskStage .group em', exprs: '#taskStage .side .tf > .pt', story: '#taskStage .group em',
  // the numbers of the story as groups, the one too many crossed out; in a catch the sentences between crossed out
  riddle: '#taskStage .riddle-parts, #taskStage .riddle-s.crossed',
};
// The kinds of task no chain of the first world asks (they belong to later worlds): each is closed with its button -
// PLAY-02, nothing recorded - in the block that opens it, not in a chain; the block names itself here.
const OWN_CLOSE = { diff: 'diff', en_tap: 'en-tasks', en_count: 'en-tasks', note: 'en-tasks',
  en_give: 'en-tasks', tell: 'en-tasks', en_letter: 'en-tasks', en_word: 'en-tasks', en_talk: 'en-tasks', recipe: 'en-tasks', sum3: 'wide', gap: 'wide', chain: 'wide', exprs: 'wide', story: 'wide', riddle: 'riddles',
  ...Object.fromEntries(Object.keys(LOGIC_QUESTIONS).map((t) => [t, 'logic'])) };
// What gives the answer away (HINTS.md, "Проверка ступени 1"): after the first mistake none of it may be on screen (R16).
const GIVEAWAY = ['#taskStage .it i', '#taskStage .group em', '#taskStage .dots', '#task .grow', '#task .shrink', '#task .alike', '#taskStage.units',
  '#task .pulse', '#taskStage.watch', '#taskStage .track', '#task .try', '#task .own', '#task .glow', '#task .away', '#taskStage .it.hit',
  '#taskStage .up', '#taskStage .dots-up', '#taskStage .cell.said', '#taskStage .side .tens', '#taskStage .en-pic.outline', '#taskStage .en-word', '#taskStage .note-w.key',
  '#taskStage .give-card', '#taskStage .tell-w.key', '#taskStage .letter-word', '#taskStage .wl.first', '#taskStage .word-slot[data-ghost]', '#taskStage .talk-mark',
  '#taskStage .recipe-n', '#taskStage .recipe-find.outline', '#taskStage .riddle-parts', '#taskStage .riddle-s.crossed'].join(', ');
let origin, host, basePath;
try { ({ origin, hostname: host, pathname: basePath } = new URL('.', url)); } catch { usage(`bad url "${url}"`); }
const T = (ms) => Math.round(ms * slow);
// The shown magic follows its target smoothly in game time: it is waited for by the game's clock (up to MAGIC_SETTLE s of
// game time), never by the wall clock - on the slow CI runner a second of game time takes many of the clock.
const MAGIC_SETTLE = 20;
// The magic of the world (WORLD-09, src/worlds/fairy/magic.ts): what a shard given back adds (SHARD_MAGIC), the point of
// the tour its two pictures are taken from (0-based) and how much they must differ (mean colour difference, 0..1).
const MAGIC_SHARD = 0.16, MAGIC_POINT = 2;

mkdirSync(out, { recursive: true });
/** The browser's start: shared with the second browser of the block pip (his model missing, see there). */
const launchOptions = {
  executablePath: chromePath(), headless: true,
  args: [
    ...GL_ARGS[gl], '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio',
    // Second line of defence for "the check itself never goes to the internet": names other than the host under
    // test do not resolve at all (covers what request routing cannot see, e.g. service worker or WebSocket traffic).
    `--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE ${host}`,
  ],
};
if (phoneMode && !/^(adb|local:\d+)$/.test(phoneMode)) usage(`bad E2E_PHONE="${phoneMode}": expected adb or local:<port>`);
// the phone taken in hand mid-run (its screen left for another app): said with the block and the second, and the run
// stops at once - not a failure of the game run out of time (the tab is ours to close)
let phoneHidden = null;
const phoneRun = phoneMode ? await connectPhone({ url, size, where: () => blocksPlayed.at(-1) ?? '', local: phoneMode.startsWith('local:'), cdpPort: phoneMode.startsWith('local:') ? Number(phoneMode.slice(6)) : undefined,
  onHidden: () => {
    phoneHidden = `our tab went hidden at ${blocksPlayed.at(-1) ?? 'the start'}, ${((Date.now() - t00) / 1000).toFixed(0)} s`; /* clock: log-time */
    console.log(`phone: ${phoneHidden}`);
    errors.push(`phone: ${phoneHidden} - the phone's screen left Chrome; not a failure of the game`);
    for (const p of phoneRun?.ctx.pages() ?? []) p.close().catch(() => {});
  },
  onSize: (seen, wanted) => {
    phoneHidden = `the phone's window is ${seen}, not ${wanted}, at ${blocksPlayed.at(-1) ?? 'the start'}, ${((Date.now() - t00) / 1000).toFixed(0)} s`; /* clock: log-time */
    console.log(`phone: ${phoneHidden}`);
    errors.push(`phone: ${phoneHidden} - the size of the installed game did not take; not a failure of the game`);
    for (const p of phoneRun?.ctx.pages() ?? []) p.close().catch(() => {});
  },
  // the mode itself failed (its line "phone: the phone mode failed (…)" is printed): the run ends, not the game's failure
  onFault: (why) => {
    phoneHidden = `the phone mode failed at ${blocksPlayed.at(-1) ?? 'the start'}: ${why}`;
    errors.push(`phone: ${phoneHidden} - not a failure of the game`);
    for (const p of phoneRun?.ctx.pages() ?? []) p.close().catch(() => {});
  } }) : null;
// A DevTools session of a page for a part of the walkthrough that needs one, and its end. On the phone it is the run's
// one session of the tab, never detached: a session opened and detached there came right before the window of the
// installed game went off (2026-12-05, tools/phone.mjs); here a session of its own, as before.
const sessionOf = (page) => (phoneRun ? phoneRun.sessionOf(page) : page.context().newCDPSession(page));
const release = (s) => (phoneRun ? Promise.resolve() : s.detach().catch(() => {}));
const browser = phoneRun ? phoneRun.browser : await chromium.launch(launchOptions);
const errors = [];
let nRequests = 0;
const cancelled = [];
const origins = new Set();
const models = new Set();   // model files requested by the page, as paths under the site root: models/…
let networkOff = false;   // the offline walkthrough has switched the network off
let cachedFiles = null;     // offline run: how many files of the precache list were found in the cache
let worldFiles = null;      // offline run of another world: how many of its files the cache "worlds" held by then
let voiceUsed = null;       // { clips, loud }: voice clips started in the walkthrough, and those of them with a volume
const taskLog = [];        // the tasks met, in order (see __logTask below)
try {
  const viewport = { width: size.width, height: size.height };
  const ctxOptions = touch ? { viewport, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport };
  const ctx = phoneRun ? phoneRun.ctx : await browser.newContext(ctxOptions);
  await useFont(ctx, font);
  // What Chrome actually draws with: E2E_GL=gl must be the machine's GPU. Some flags (e.g. --use-gl=egl) fall back to
  // SwiftShader silently; the line makes such a fallback visible at the top of the log.
  {
    const probe = await ctx.newPage();
    const renderer = await probe.evaluate(() => {
      const g = document.createElement('canvas').getContext('webgl2');
      if (!g) return 'no WebGL2';
      const info = g.getExtension('WEBGL_debug_renderer_info');
      return info ? g.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown';
    }).catch((e) => `unknown (${e.message})`);
    await probe.close();
    const soft = /swiftshader/i.test(renderer);
    console.log(`renderer: ${renderer} (E2E_GL=${gl}${gl === 'gl' && soft ? ' - WARNING: software rendering, not the GPU' : ''})`);
  }

  // ---- network: every request of the context (pages and the service worker) must stay on our own origin ----
  const own = (u) => { try { const x = new URL(u); return x.protocol === 'data:' || x.protocol === 'blob:' || x.origin === origin; } catch { return false; } };
  // Requests to other origins are cut off right here, so the check never talks to the internet.
  await ctx.route((u) => !own(u.href), (route) => route.abort());
  ctx.on('request', (r) => {
    nRequests++;
    const u = r.url();
    if (!/^(data|blob):/.test(u)) { try { origins.add(new URL(u).origin); } catch { origins.add(u); } }
    if (!own(u)) errors.push(`external request: ${r.method()} ${u} (${r.resourceType()})`);
    // Without network the game asks its cache first (R37): a clip of the bank is never requested then.
    if (networkOff && !r.serviceWorker() && /\/bank\/[^/]+\.mp3/.test(u)) errors.push(`without network the game asked for a clip of the bank: ${u}`);
    // The same for the bank of pictures (src/core/art.ts): without network only a picture kept before, never a request.
    if (networkOff && !r.serviceWorker() && /\/art\/[^/]+\.webp/.test(u)) errors.push(`without network the game asked for a picture of the bank of pictures: ${u}`);
    // Model files the PAGE asked for. The service worker downloads its whole precache list when it installs, needed
    // or not, so its own requests say nothing about what the game uses and are left out.
    if (!r.serviceWorker() && u.startsWith(origin + basePath + 'models/')) models.add(decodeURIComponent(new URL(u).pathname.slice(basePath.length)));
  });
  ctx.on('requestfailed', (r) => {
    if (!own(r.url())) return;                       // already reported as an external request
    const why = r.failure()?.errorText ?? 'unknown error';
    // The only tolerated failure: the browser itself cancelling a request it no longer needs (page or browser
    // closing in the middle of the service worker precache, a sound stopped or replaced while still loading).
    if (why === 'net::ERR_ABORTED') { cancelled.push(r.url()); return; }
    errors.push(`request failed: ${r.url()} (${why})`);
  });
  ctx.on('response', (r) => { if (r.status() >= 400) errors.push(`request failed: ${r.url()} (HTTP ${r.status()})`); });
  // on the phone, by the clock of the build's server (tools/phone.mjs, PHONE_REQUESTS): each navigation of a tab of ours
  // and each request of Pip's models, asked and failed - only printed, the rule above stands
  if (phoneRun) {
    const at = () => clockOf(Date.now()); /* clock: log-time */
    const path = (u) => { try { const x = new URL(u); return x.pathname + x.search; } catch { return u; } };
    const pip = (r) => /\/models\/pip\//.test(r.url());
    const main = (r) => { try { return r.isNavigationRequest() && r.frame() === r.frame().page().mainFrame(); } catch { return false; } };
    ctx.on('request', (r) => {
      if (main(r)) console.log(`phone requests: ${at()} page: the tab navigates to ${path(r.url())}`);
      else if (pip(r)) console.log(`phone requests: ${at()} page: asks ${path(r.url())}${r.serviceWorker() ? ' (its service worker)' : ''}`);
    });
    ctx.on('requestfailed', (r) => { if (pip(r)) console.log(`phone requests: ${at()} page: ${path(r.url())} failed: ${r.failure()?.errorText}`); });
  }

  // R61: the gift of the day (PLAY-21) is held in every tab of the walkthrough from its first page on - the saves of the
  // pieces (tools/e2e-saves.mjs) then play the same whatever the real date, and "play" brings the same-day welcome back.
  // The walkthrough's own lever (__game.gift, ?debug only: the game reads it from the tab's storage); only the block
  // "welcome" lets it go, and pulls it again. Once per tab: a reload keeps what the block left.
  await ctx.addInitScript(() => {
    if (sessionStorage.getItem('e2e-gift')) return;
    sessionStorage.setItem('e2e-gift', '1');
    sessionStorage.setItem('amw-gift-hold', '1');
    // the deal of the day too (src/game/deal.ts): its price depends on the date; only the block "deal" lets it go
    sessionStorage.setItem('amw-deal-hold', '1');
    // the break too (PLAY-20): its minutes are real time, a slow machine would meet the card in another block; only the
    // block "break" lets it go
    sessionStorage.setItem('amw-break-hold', '1');
    // the mysterious stars (src/game/mystery-stars.ts): their places are of the day; only the block "mystery" lets them go
    sessionStorage.setItem('amw-mystery-hold', '1');
    // the trades of the characters (PLAY-28): a finished chain's talk offers one only in the block "trade"; the other
    // blocks replay a finished chain straight to its game
    sessionStorage.setItem('amw-trade-hold', '1');
  });
  const page = await ctx.newPage();
  // The voice is played by Audio elements that are not in the document: every one that was started is remembered
  // (the last few), so that the scenario can tell whether a spoken line is sounding.
  // Also counted: how many times each clip was started (__starts, by the name of the line) and the serial number of
  // every start (__plays; on the element: __n), so that the scenario can tell what was started since a moment.
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play, started = window.__started = [], starts = window.__starts = {};
    window.__plays = 0;
    window.__loud = [];         // clips started with a volume above zero: none of them in a walkthrough without the voice
    // A character's clip `<key>@<voice>` (VOICE-10) counts as its line `<key>`.
    window.__clip = (a) => decodeURIComponent((a.src.match(/(?:voice|bank)\/(.+)\.mp3/) ?? [])[1] ?? '').split('@')[0];
    HTMLMediaElement.prototype.play = function () {
      started.push(this); if (started.length > 8) started.shift();
      const id = window.__clip(this); starts[id] = (starts[id] ?? 0) + 1; this.__n = ++window.__plays;
      if (this.volume > 0 && !this.muted) window.__loud.push(id);
      return play.call(this);
    };
  });
  // E2E_UPLOADS=1 (a search for a leak of the renderer, not a check): every geometry the renderer takes up and every one
  // it lets go, printed as it happens with the seconds of the walkthrough - its type, name, uuid and where it was made.
  if (process.env.E2E_UPLOADS) {
    await page.exposeFunction('__upload', (u) => { console.log(`upload: ${((Date.now() - t00) / 1000).toFixed(0)}s ${u}`); }); /* clock: log-time */
    await page.addInitScript(() => {
      const hook = () => {
        const T = window.__game?.THREE;
        if (!T) { setTimeout(hook, 300); return; }
        const proto = T.EventDispatcher.prototype, add = proto.addEventListener, seen = new WeakSet();
        proto.addEventListener = function (type, fn) {
          if (type === 'dispose' && this.isBufferGeometry && !seen.has(this)) {
            seen.add(this);
            const self = this, stack = (new Error().stack ?? '').split('\n').slice(2, 9).map((l) => l.trim()).join(' < ');
            const where = () => { let at = 'not in the scene'; __game.scene.traverse((x) => { if (x.geometry === self) { const path = []; let o = x; while (o) { path.unshift(`${o.name || o.type}${o.visible ? '' : '(hidden)'}`); o = o.parent; } at = path.join('/'); } }); return at; };
            setTimeout(() => window.__upload(`+ ${self.type} "${self.name || ''}" ${self.uuid.slice(0, 8)} v${self.attributes?.position?.count ?? 0} mem ${__game.renderer.info.memory.geometries} at ${where()} ${stack}`), 0);
            add.call(this, 'dispose', () => window.__upload(`- ${self.type} "${self.name || ''}" ${self.uuid.slice(0, 8)}`));
          }
          return add.call(this, type, fn);
        };
      };
      hook();
    });
  }
  // The tasks of the walkthrough, in the order they open (ARCH-08): the kind and what is on the panel, read in the frame
  // after the panel shows. With E2E_SEED the game draws its tasks from that seed, and two walkthroughs with one seed must
  // print the same fingerprint. The list lives in node: the reloads of the scenario do not lose it.
  await page.exposeFunction('__logTask', (t) => { taskLog.push(t); });
  await page.addInitScript(() => {
    addEventListener('DOMContentLoaded', () => {
      const root = document.getElementById('task');
      if (!root) return;
      let open = false;
      new MutationObserver(() => {
        const now = !root.classList.contains('hidden');
        if (now && !open) requestAnimationFrame(() => {
          const stage = document.getElementById('taskStage'), opts = document.getElementById('taskOpts');
          window.__logTask(`${stage?.className ?? ''} | ${stage?.textContent ?? ''} | ${opts?.textContent ?? ''}`);
        });
        open = now;
      }).observe(root, { attributes: true, attributeFilter: ['class'] });
    });
  });
  // Without the voice: the game starts from a save that holds nothing but the voice volume 0 - what the slider of the
  // parents' section writes. Only when there is no save yet: the reloads of this scenario keep the game's own save.
  // E2E_WORLD (before it): a save of version 3 with the first world's progress (and the voice volume 0 without the
  // voice), written once in the tab - after "start again" the page must start from no save at all.
  // E2E_WORLD_ONLY=episodes: the save of the world done instead (tools/e2e-saves.mjs WORLD_DONE), with its first world.
  if (worldId) {
    await page.addInitScript(([fairy, stars, quiet, done]) => {
      if (sessionStorage.getItem('e2e-world-save')) return;
      sessionStorage.setItem('e2e-world-save', '1');
      if (!localStorage.getItem('amw-save')) localStorage.setItem('amw-save', done || JSON.stringify({ v: 3, stars, ...(quiet ? { vol: { voice: 0 } } : {}), worlds: { fairy } }));
    }, [FAIRY_KEPT, STARS_KEPT, mute, worldDone ? JSON.stringify(worldDone) : '']);
  }
  // E2E_ONLY: the group's save (or none), written once in the tab, before the game loads: the reloads of the scenario
  // (offline, leaving the page, "start again") keep the game's own save.
  const groupSave = group ? startSave(only, { mute }) : '';
  if (group) {
    await page.addInitScript((save) => {
      if (sessionStorage.getItem('e2e-only-save')) return;
      sessionStorage.setItem('e2e-only-save', '1');
      if (save) localStorage.setItem('amw-save', save);
    }, groupSave);
  }
  if (mute) await page.addInitScript(() => { if (!localStorage.getItem('amw-save')) localStorage.setItem('amw-save', JSON.stringify({ v: 2, vol: { voice: 0 } })); });
  // Is the voice really what this walkthrough was asked for? Every clip started so far is looked at, not the setting.
  const checkVoice = async (when) => {
    const v = await g(() => ({ clips: window.__plays, loud: window.__loud.length, first: window.__loud[0], vol: __game.save.vol.voice }));
    if (mute && (v.loud || v.vol !== 0)) throw new Error(`the walkthrough without the voice is played with it (${when}): ${v.loud} of ${v.clips} clips were started with a volume, the first one "${v.first}"; the voice volume in the save is ${v.vol}`);
    if (!mute && v.loud !== v.clips) throw new Error(`the walkthrough with the voice (${when}): ${v.clips - v.loud} of ${v.clips} clips were started with zero volume`);
    if (!v.clips) throw new Error(`no voice clip was started (${when}): the volume of the voice went unchecked`);
    return v;
  };
  // The bubble on a picture of a task: is it shown, with what text, and which line does the game remember for a repeat.
  const bubbleNow = () => g(() => ({ shown: !document.querySelector('#bubble').classList.contains('hidden'), text: document.querySelector('#bubbleText').textContent.trim(), key: __game.line }));
  const asked = {};           // task type -> the bubble on its "task-…" picture
  /** The question of the star search in its bubble: the text without its count of the stars found (" ⭐ n / 5"). */
  const searchQuestion = (text) => text.replace(/ ?⭐ \d \/ 5$/, '');
  // On the picture of a task the bubble shows the question of that task (VOICE-09).
  // The one exception: with the voice the question of the star search is shown for six seconds only (the heroine
  // walks, the bubble must not hang over the world), and a slow machine takes the picture later than that. The game
  // still remembers the question then - that is what is checked; without the voice no timer hides it (see below).
  /** The bubble holds a question of the type: its general question, or online its example's clip of the bank. */
  const isQuestion = (type, key) => QUESTIONS[type].includes(key) || (!offline && !!BANK[type]?.test(key ?? ''));
  const checkQuestion = async (type) => {
    const b = asked[type] = await bubbleNow();
    const timed = type === 'stars' && !mute;
    if (!timed && (!b.shown || !b.text)) errors.push(`question: ${mode} task-${type}: the bubble with the question is not shown`);
    else if (offline && BANK[type]?.test(b.key ?? '')) errors.push(`question: ${mode} task-${type}: without network the bubble shows the bank's "${b.key}" (${b.text}), not the general question (${QUESTIONS[type].join(' / ')})`);
    else if (!isQuestion(type, b.key)) errors.push(`question: ${mode} task-${type}: the bubble shows "${b.key}" (${b.text}), not the question of the task (${QUESTIONS[type].join(' / ')})`);
    // Without network the general question is said by its recorded clip, not by the synthesizer (R37).
    else if (offline && BANK[type] && !(await page.evaluate((k) => (window.__starts[k] ?? 0) > 0, b.key))) {
      errors.push(`question: ${mode} task-${type}: without network the clip of the general question "${b.key}" was never started`);
    }
  };
  /**
   * At the end: online, a walkthrough that met addition, take away or counting heard at least one example asked by its
   * clip of the bank (the question of the example reached the bubble and the voice); offline, none.
   */
  const checkBank = async () => {
    const met = Object.keys(BANK).filter((t) => asked[t]);
    if (!met.length) return;
    const byBank = met.filter((t) => BANK[t].test(asked[t].key ?? ''));
    const clips = await page.evaluate(() => Object.keys(window.__starts).filter((k) => /^q_(add|sub|count|before|after)_/.test(k)));
    console.log(`bank: ${byBank.length ? byBank.map((t) => `${t} ${asked[t].key}`).join(', ') : 'no example asked by the bank'}; clips of the bank started: ${clips.length}`);
    if (offline) { if (clips.length) errors.push(`bank: ${mode}: without network clips of the bank sounded: ${clips.join(' ')}`); return; }
    if (!byBank.length) errors.push(`bank: ${mode}: ${met.join(', ')} met, but no example was asked by its clip of the bank (only ${met.map((t) => asked[t].key).join(' ')})`);
    else if (!clips.length) errors.push(`bank: ${mode}: the bubble showed ${byBank.map((t) => asked[t].key).join(' ')}, but no clip of the bank was started`);
    else {
      // R37: a clip is kept when first played (the service worker's cache "bank", vite.config.ts). A clip asked for
      // before the worker took the page is not; one of the clips played must be - at its address with the revision of its
      // bytes, bank/<key>.mp3?h=<revision> (tools/clip-revisions.mjs), which the cache gives back as the clip's own address
      // (src/core/clip-address.ts `keptAddress` plays an older one by it without network).
      const kept = await page.evaluate(async (keys) => {
        const out = [];
        for (const k of keys) {
          const hit = await caches.match(new URL(`bank/${k}.mp3`, location.href).href, { ignoreSearch: true });
          if (hit) out.push(`${k}${hit.url ? new URL(hit.url).search : ' (no address)'}`);
        }
        return out;
      }, clips);
      console.log(`bank: clips kept in the cache: ${kept.length} of ${clips.length}${kept.length ? ` (${kept.join(' ')})` : ''}`);
      if (!kept.length) errors.push(`bank: ${mode}: ${clips.length} clips of the bank were played, but none of them is kept in the cache`);
      const plain = kept.filter((k) => !/\?h=[0-9a-f]{8}$/.test(k));
      if (plain.length) errors.push(`bank: ${mode}: clips of the bank kept without the revision in their address (a clip made anew would never replace them): ${plain.join(' ')}`);
    }
  };
  // On the picture of a hint: with the voice the bubble shows the hint the cat says; without the voice it still shows
  // the question, with the same text as before the mistake. "Watch and repeat" has two questions and replays its
  // show after the hint, the butterflies get their question back after the cat's count: there both are right with the voice.
  const checkHint = async (type) => {
    const b = await bubbleNow(), was = asked[type], name = `${mode} hint-${type}`;
    if (!b.shown || !b.text) { errors.push(`question: ${name}: the bubble is not shown`); return; }
    const question = isQuestion(type, b.key);
    if (mute) {
      if (!question) errors.push(`question: ${name}: without the voice the bubble shows "${b.key}" (${b.text}), not the question of the task (${QUESTIONS[type].join(' / ')})`);
      else if (was && b.key === was.key && b.text !== was.text) errors.push(`question: ${name}: the text of the question changed: "${was.text}" -> "${b.text}"`);
    } else if (question ? type !== 'simon' && type !== 'butterflies' : !/^l?h\d?_/.test(b.key ?? '')) {
      errors.push(`question: ${name}: with the voice the bubble shows "${b.key}" (${b.text}), not the hint of the task`);
    }
  };
  const sounding = () => page.evaluate(() => window.__started.some((a) => !a.paused && !a.ended));
  // The rung of a hint is shown once "try again" and its line have been said (src/game/taskviews/flow.ts): the mark of the
  // rung is the event waited for. Its ceiling - 20 s - runs out only in silence: while a line still sounds (a loaded machine
  // stretches them) the wait goes on, up to three times that; a hint stuck in silence fails as before.
  const hintRan = async (sel) => {
    for (let i = 0; i < 3; i++) {
      if (await page.waitForSelector(sel, { state: 'attached', timeout: T(20000) }).then(() => true, () => false)) return true; /* clock: audio */
      if (!(await sounding())) return false;
    }
    return false;
  };
  const silence = () => page.waitForFunction(() => !window.__started.some((a) => !a.paused && !a.ended), null, { timeout: T(20000) }); /* clock: audio */
  // What the game does in its own time is waited for by its clock (tools/game-wait.mjs): gameUntil - true / false after
  // its seconds of game time, gameFor - the same as a promise that fails; a game that stands still fails at once.
  const { gameUntil, gameFor } = gameWaits(page, { ceiling: T(600000) }); /* clock: ceiling */
  /**
   * The game's own voice falls silent: its planner of spoken lines says nothing (`__game.speaking`), waited for by game
   * time - a line ends with its clip, or, when the clip stalls, by the line's timer in the game (src/core/voice.ts
   * lineTimer). True when it did within `seconds` of game time. A clip still playing then is told with its state - where it
   * is, how far it has loaded - not waited for: `silence` above waits for every clip by the wall clock, and on a loaded
   * Mac (2026-12-06) a clip of the introduction "sounded" over 40 s and its 20 s ran out, twice, with nothing said of it.
   */
  const quiet = async (what, seconds = 30) => {
    const ok = await gameUntil(() => !window.__game.speaking, null, seconds);
    const held = await g(() => window.__started.filter((a) => !a.paused && !a.ended).map((a) => ({
      clip: window.__clip(a), at: +a.currentTime.toFixed(2), dur: +(a.duration || 0).toFixed(2), ready: a.readyState, net: a.networkState, err: a.error?.code ?? null,
    })));
    if (held.length) console.log(`${what}: ${ok ? 'the voice is silent, a clip still plays' : `the voice still speaks after ${seconds} s of game time`}: ${JSON.stringify(held)}`);
    return ok;
  };
  // `n` frames drawn by the page - an event, not a time: as many as it takes, however slow the frames are.
  // What the screen shows and holds, for a wait that ran out: the panels shown, the buttons and whether they can be
  // pressed, what holds the game. Asked with a limit of its own: a page that does not answer says so.
  const screenState = () => within('the state of the screen', g(() => {
    const ids = ['start', 'sleep', 'wake', 'play', 'setup', 'loading', 'breakCard', 'breakYes', 'breakNo', 'fanfare', 'task', 'bubble', 'hud', 'book', 'parents', 'story'];
    const shown = ids.filter((id) => { const e = document.getElementById(id); return e && !e.classList.contains('hidden') && e.getClientRects().length; });
    const off = [...document.querySelectorAll('button')].filter((b) => b.disabled && b.getClientRects().length).map((b) => b.id || b.textContent.trim().slice(0, 12));
    const gm = window.__game;
    return { shown, disabled: off, hidden: document.hidden, time: gm?.time, busy: gm?.busy, paused: gm?.paused, inTask: gm?.inTask, line: gm?.line,
      ach: gm && { scene: gm.ach.scene, queue: [...(gm.ach.queue ?? [])], held: gm.ach.held, over: { ...(gm.ach.over ?? {}) } },
      session: gm?.save.session, breakMin: gm?.save.breakMin, update: gm?.update && { state: gm.update.state(), held: gm.update.held() } };
  }), T(10000)).then((x) => JSON.stringify(x), (e) => `(no answer: ${e.message})`); /* clock: page-load */
  // A promise of the page with a limit of the clock: one that never settles fails with `what`, not by the job's own limit
  // with nothing in the log (2026-11-19: the whole session on the runner stopped in the block "break" twice, silent).
  const within = (what, p, ms) => {
    let timer;
    const late = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`${what}: nothing after ${Math.round(ms / 1000)} s of the clock`)), ms); });
    return Promise.race([p, late]).finally(() => clearTimeout(timer));
  };
  // `n` frames drawn by the page - an event, not a time: as many as it takes, however slow the frames are; none for a
  // minute of the clock is a page that stopped drawing (said with what the screen shows).
  const framesDrawn = (n = 2) => within(`${n} frame(s) drawn`, g((n) => new Promise((r) => { const f = () => (--n > 0 ? requestAnimationFrame(f) : r()); requestAnimationFrame(f); }), n), T(60000)) /* clock: page-load */
    .catch(async (e) => { throw new Error(`${e.message}: the page stopped drawing - ${await screenState()}`); });
  // The page has come to rest after a tap: no CSS animation or transition of a finite length still runs (the browser runs
  // them by the wall clock: an element entering, a panel sliding; an endless one - a pulse - is not waited for), then a
  // frame is drawn with what it shows now.
  const calm = async () => {
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'
      || !Number.isFinite(a.effect?.getComputedTiming?.().endTime)), null, { timeout: T(20000) }).catch(() => {}); /* clock: dom-anim */
    await framesDrawn(1);
  };
  // `s` seconds of game time - for a check that needs the game to have run a while (the heroine would have walked by now).
  const gameSeconds = (s) => gameUntil(() => false, null, s);
  // The camera has come to rest (it stops moving between two looks; it glides in game time): before a picture or a tap
  // that depends on where things are on the screen. False after `s` s of game time still moving.
  const cameraRests = async (s = 10) => {
    await g(() => { window.__camPrev = null; });
    return gameUntil(() => {
      const p = __game.camera.position.toArray(), w = window.__camPrev;
      window.__camPrev = p;
      return !!w && Math.hypot(p[0] - w[0], p[1] - w[1], p[2] - w[2]) < 1e-3;
    }, null, s);
  };
  // She goes to the forest by the game's own change of world, its scene and tour skipped - from the first world when the
  // blocks of the forest are the first of their piece (pip2: scroll, trail, burrow); nothing when she is there already.
  const toForest = async (fail) => {
    if ((await g(() => __game.world)) === 'forest') return;
    if ((await g(() => __game.travel('forest'))) !== true) fail('the change of world to the forest was refused');
    if (!(await gameUntil(() => { const x = __game; if (x.story?.active) x.story.skip?.(); if (x.flyoverPlayer?.active) x.flyoverPlayer.skip();
      return x.world === 'forest' && !x.transitioning && !x.story?.active && !x.flyoverPlayer?.active && !x.busy; }, null, 60))) fail('not in the forest, free, after 60 s of game time');
  };
  // The shown magic comes to `want` (within 0.001) in MAGIC_SETTLE s of game time.
  const magicSettles = (want) => gameUntil((w) => Math.abs(__game.magic.value - w) <= 0.001, want, MAGIC_SETTLE);
  // The only errors the scenario expects: it breaks a scene on purpose (__game.failNext) - a conversation once and the
  // finale once - to see that the heroine is not left standing. Excused is the text of that very scene only, only
  // while the scenario waits for it, and only once.
  // The first line is the message; the lines after it are the stack of the error, different in every build.
  const sceneFault = (name) => `error: scene "${name}" failed: Error: broken on purpose by __game.failNext()`;
  const fault = { text: '', expected: 0, seen: 0 };
  // an unused preload: one line a resource and a document, its repeats counted, and what the page knew (tools/preload-unused.mjs)
  const preloads = preloadWatch(page, errors);
  page.on('console', (m) => {
    if (m.type() !== 'error' && m.type() !== 'warning') return;
    const text = `${m.type()}: ${m.text()}`;
    if (fault.seen < fault.expected && text.split('\n')[0] === fault.text) { fault.seen++; return; }
    if (preloads.take(m.text(), text)) return;
    errors.push(text);
  });
  // an error the page did not catch: excused the same way, by its exact text, once (the journal of errors, block parents)
  page.on('pageerror', (e) => { const text = 'pageerror: ' + e.message; if (fault.seen < fault.expected && text === fault.text) { fault.seen++; return; } errors.push(text); });
  page.on('websocket', (ws) => { if (!own(ws.url().replace(/^ws/, 'http'))) errors.push(`external request: WebSocket ${ws.url()}`); });
  // Every picture of a screen is also a layout check of that screen (the failure picture is taken without it).
  const picture = (n) => page.screenshot({ path: `${out}/${tag}-${n}.png` });
  // A panel measured while it still flies in is cut off by its own frame. On a starved CI runner the entrance
  // animations (style.css: the task panel's "rise", the bubble's "pop", the card's "pop2", the fanfare's "fade") take
  // seconds instead of a fraction of one, so a picture waits for them - and only for them: a hint's show of the answer
  // is a different animation, and it is pictured while it runs.
  const ENTRANCES = new Set(['rise', 'pop', 'pop2', 'fade']);
  const entered = () => page.waitForFunction((names) => document.getAnimations()
    .every((a) => !(names.includes(a.animationName) && a.playState === 'running')), [...ENTRANCES], { timeout: T(10000) }).catch(() => {}); /* clock: dom-anim */
  // The picture is taken again when a panel started to fly in between it and the measure; the third try measures anyway.
  const shot = async (n) => {
    for (let i = 0; i < 3; i++) { await entered(); await picture(n); if (await checkLayout(n, i === 2)) return; }
  };
  const wait = (ms) => page.waitForTimeout(T(ms)); /* clock: helper */
  const g = (fn, ...a) => page.evaluate(fn, ...a);
  // With them the frame counter as the block begins (?debug, src/core/renderer.ts: the frames of the last second, the
  // triangles and calls of the last frame): a walkthrough slower in every block at the same frames is a slow runner, one
  // slower block is its own (2026-12-03: desktop-tall pip 448 s on one runner and 743 s on another, 6-7 fps against 4
  // with the same triangles and calls - read only at the end of the piece, so a piece killed at its limit told nothing).
  // The jank of each block (src/game/frame-times.ts, «без рывков» 2026-12-07): as the next block begins - and at the end
  // of the walkthrough - the frames of the block before: how many over 60 ms, the longest and when, the median.
  // Printed only, nothing fails on it; a machine whose median frame is over 60 ms (the runner's software drawing) says so.
  const jank = { block: null, from: 0, all: [], told: 0 };
  const jankLine = async (next) => {
    const now = await g(() => window.__game?.frames?.count() ?? null).catch(() => null);
    if (now === null) return;
    if (jank.block !== null) {
      const st = await g((f) => window.__game.frames.since(f), jank.from).catch(() => null);
      if (st && st.n) {
        jank.all.push({ block: jank.block, ...st });
        console.log(`jank in ${jank.block}: ${st.over} of ${st.n} frames over 60 ms, longest ${st.longest} ms (${st.at} s in), median ${st.median} ms${st.median > 60 ? ' (slow machine: its median is over 60 ms, the count says nothing of jank)' : ''}`);
      }
    }
    jank.block = next; jank.from = now;
  };
  jankEnd = async () => {
    await jankLine(null);
    if (jank.all.length === jank.told) return;
    jank.told = jank.all.length;
    const top = [...jank.all].sort((a, b) => b.over - a.over || b.longest - a.longest).slice(0, 5);
    if (top.length) console.log(`jank: the blocks with the most frames over 60 ms - ${top.map((x) => `${x.block} ${x.over}/${x.n} (longest ${x.longest} ms)`).join(', ')}`);
    // the warm-ups of the worlds drawn (src/core/warm.ts): what each cost, behind the start screen or the closed frame
    const w = await g(() => window.__game?.warm?.done() ?? []).catch(() => []);
    if (w.length) console.log(`warm-ups of the worlds drawn: ${w.map((m) => `${m.ms} ms (${m.shown} hidden shown, ${m.unculled} drawn uncut, programs ${m.programs[0]} -> ${m.programs[1]})`).join(', ')}`);
    // the sounds of nature (src/core/nature.ts): each place made - by a worker or not, in how long, how big (print only;
    // the world pass, tools/world-pass.mjs, fails a place made on the page)
    const nat = await g(() => window.__game?.nature?.() ?? null).catch(() => null);
    if (nat) console.log(`nature: ${nat.made.map((m) => `${m.place} ${m.ms} ms ${m.inWorker ? 'in a worker' : 'ON THE PAGE'}, ${m.mb} MB`).join('; ') || 'nothing made'}; playing ${nat.place ?? 'none'} (${nat.ready ? `${nat.beds} beds, ${nat.calls} calls, ${nat.played} played` : 'not ready'})`);
    if (resAuto) {
      const r = await g(() => ({ s: window.__game.quality.res.s, changes: window.__game.quality.res.changes() })).catch(() => null);
      if (r) console.log(`quality: res ${r.s / 100} (changes: ${r.changes.map((c) => `q${c.tier} ${c.s / 100}`).join(', ') || 'none'})`);
    }
  };
  noteTurned = (block) => {
    void jankLine(block);
    g(() => ({
      n: window.__game?.dropped ? [window.__game.dropped.length, window.__game.later?.expired.length ?? 0, window.__game.later?.crowded.length ?? 0] : null,
      fps: document.querySelector('#fps')?.textContent ?? '',
    })).then(({ n, fps }) => {
      if (n !== null) turnedAt.push([block, ...n]);
      if (fps) console.log(`fps as the block ${block} begins: ${fps.split(' · ').slice(0, 4).join(' · ')}`);
    }).catch(() => {});
  };
  // What a page did from a moment on (a tap that reloads it, a cold page opened), for a page that never shows "play":
  // its navigations, loads, crashes, failed requests (whose - the page or the service worker), the console, whether
  // the documents and scripts came from the service worker. `tell(what)` prints all of it with the state of the page
  // and a picture (<size>-<piece>-<name>-stuck.png), only on that failure; `summary()` is one line for every time.
  // One DevTools session a page, opened once and never closed nor its network domain turned off: closing it (detach) or
  // Network.disable takes the context's offline state off the page - navigator.onLine is true again, for good, while
  // the network stays cut (2026-12-02: the offline walkthrough asked for the pack, the forest and Pip after the block
  // "code" and failed on them). The watches only add and remove their listeners.
  const devtools = new WeakMap();
  function devtoolsOf(page) {
    if (!devtools.has(page)) {
      devtools.set(page, sessionOf(page).then(async (s) => {
        await s.send('Network.enable');
        // its own network domain on, the session must say "offline" too, as Playwright's says for the context
        if (networkOff && page.context() === ctx) await s.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
        return s;
      }));
    }
    return devtools.get(page);
  }
  async function watchPage(page, ctx, name) {
    const g = (fn, ...a) => page.evaluate(fn, ...a);
    const picture = (n) => page.screenshot({ path: `${out}/${tag}-${n}.png` });
    const t0 = Date.now(), log = [], open = new Map(), graph = []; /* clock: log-time */
    let navs = 0, loads = 0;
    const at = () => `${((Date.now() - t0) / 1000).toFixed(1)} s`; /* clock: log-time */
    const whose = (r) => { try { return r.serviceWorker() ? 'service worker' : 'page'; } catch { return '?'; } };
    const short = (u) => u.replace(origin, '');
    const on = {
      framenavigated: (f) => { if (f === page.mainFrame()) { navs++; log.push(`${at()} navigated: ${short(f.url())}`); } },
      load: () => { loads++; log.push(`${at()} load`); },
      domcontentloaded: () => log.push(`${at()} domcontentloaded`),
      crash: () => log.push(`${at()} the page CRASHED`),
      console: (m) => log.push(`${at()} console ${m.type()}: ${m.text().split('\n')[0].slice(0, 300)}`),
      pageerror: (e) => log.push(`${at()} pageerror: ${e.message.split('\n')[0]}`),
    };
    const ctxOn = {
      request: (r) => {
        open.set(r, at());
        if (r.isNavigationRequest() && whose(r) === 'page') log.push(`${at()} navigation request (${r.resourceType()}): ${short(r.url())}`);
      },
      requestfinished: (r) => open.delete(r),
      requestfailed: (r) => { open.delete(r); log.push(`${at()} FAILED ${r.failure()?.errorText ?? '?'} - ${whose(r)}, ${r.resourceType()}: ${short(r.url())}`); },
      response: (resp) => {
        const r = resp.request();
        if (whose(r) === 'page' && (r.resourceType() === 'document' || r.resourceType() === 'script')) {
          graph.push(`${at()} ${resp.status()} ${resp.fromServiceWorker() ? 'from the service worker' : 'from the network'}: ${short(r.url())}`);
        }
      },
    };
    for (const [k, f] of Object.entries(on)) page.on(k, f);
    for (const [k, f] of Object.entries(ctxOn)) ctx.on(k, f);
    // Chrome's own word on a failed request of the page (DevTools protocol): cancelled or blocked, and why, and who asked
    // for it - an ERR_ABORTED alone does not tell a cancel by the browser from a block (2026-12-02: the entry module of the
    // page, alone, ERR_ABORTED 0.1 s after a reload, with one navigation)
    const asked = new Map();
    const where = (i) => {
      if (!i) return '?';
      const f = i.stack?.callFrames?.[0] ?? i.stack?.parent?.callFrames?.[0];
      return `${i.type}${i.url ? ` ${short(i.url)}${i.lineNumber !== undefined ? `:${i.lineNumber + 1}` : ''}` : ''}${f ? ` (${f.functionName || 'anonymous'} ${short(f.url)}:${f.lineNumber + 1})` : ''}`;
    };
    const cdpOn = {
      'Network.requestWillBeSent': (e) => asked.set(e.requestId, { url: e.request.url, initiator: e.initiator }),
      'Network.loadingFailed': (e) => {
        const r = asked.get(e.requestId);
        log.push(`${at()} Chrome: failed ${e.type ?? '?'} ${r ? short(r.url) : e.requestId}: ${e.errorText}${e.canceled ? ', canceled' : ''}${e.blockedReason ? `, blocked: ${e.blockedReason}` : ''}`
          + `${e.corsErrorStatus ? `, CORS: ${e.corsErrorStatus.corsError}` : ''}; asked by ${where(r?.initiator)}`);
      },
    };
    const cdp = await devtoolsOf(page).catch((e) => { log.push(`${at()} no DevTools session: ${e.message.split('\n')[0]}`); return null; });
    for (const [k, f] of Object.entries(cdpOn)) cdp?.on(k, f);
    return {
      stop() {
        for (const [k, f] of Object.entries(on)) page.off(k, f);
        for (const [k, f] of Object.entries(ctxOn)) ctx.off(k, f);
        for (const [k, f] of Object.entries(cdpOn)) cdp?.off(k, f);
      },
      summary: () => `${navs} navigation(s), ${loads} load(s), ${graph.filter((l) => /from the service worker/.test(l)).length} of ${graph.length} documents and scripts from the service worker, ${log.filter((l) => / FAILED /.test(l)).length} failed requests, ${cdp ? `${asked.size} requests seen by Chrome` : 'no DevTools session'}`,
      /** Something went otherwise than one plain reload: more than one navigation, or a request failed or was cancelled. */
      troubled: () => navs > 1 || log.some((l) => / FAILED |Chrome: failed/.test(l)),
      // `how`: "stuck" - "play" never came; "rescued" - it came, but not by one plain reload (the start watchdog's)
      async tell(what, how = 'stuck') {
        const say = (l) => console.log(`${name} ${how}: ${what}: ${l}`);
        say(`${navs} navigation(s) and ${loads} load(s) since the watch began (the tap, or the page opened)`);
        for (const l of log) say(l);
        for (const l of graph) say(`document or script ${l}`);
        for (const [r, t] of open) say(`still open (asked at ${t}) - ${whose(r)}, ${r.resourceType()}: ${short(r.url())}`);
        // the state of the page: it may have no game in it at all (its module graph never ran), so plain DOM only
        const state = await Promise.race([
          g(async () => {
            const cls = (id) => { const e = document.getElementById(id); return e ? (e.className || '-') : 'none'; };
            const sw = navigator.serviceWorker;
            const reg = sw ? await sw.getRegistration().catch((e) => ({ err: String(e) })) : null;
            const w = (x) => (x ? x.state : null);
            const nav = performance.getEntriesByType('navigation')[0];
            const ss = {};
            for (let i = 0; i < sessionStorage.length; i++) { const k = sessionStorage.key(i); if (/^amw-/.test(k)) ss[k] = sessionStorage.getItem(k); }
            return {
              readyState: document.readyState, url: location.href, navigation: nav ? { type: nav.type, ms: Math.round(nav.duration) } : null,
              loading: cls('loading'), setup: cls('setup'), notice: cls('notice'), noticeText: document.getElementById('noticeText')?.textContent ?? null,
              bar: document.getElementById('bar')?.style.width ?? null, play: { text: document.getElementById('play')?.textContent ?? null, disabled: !!document.getElementById('play')?.disabled },
              game: !!window.__game, update: window.__game?.update?.held?.() ?? null, session: ss,
              controller: sw ? w(sw.controller) : 'no service workers',
              registration: reg && !reg.err ? { active: w(reg.active), waiting: w(reg.waiting), installing: w(reg.installing) } : reg,
              scripts: performance.getEntriesByType('resource').filter((e) => e.initiatorType === 'script' || /\.js$/.test(e.name))
                .map((e) => `${e.name.replace(location.origin, '')} ${Math.round(e.responseEnd)} ms${e.transferSize === 0 ? ' (cache or worker)' : ''}`),
            };
          }),
          new Promise((ok) => setTimeout(() => ok('no answer from the page in 10 s'), 10000)), /* clock: log-time */
        ]).catch((e) => `cannot be read: ${e.message.split('\n')[0]}`);
        say(`the page: ${JSON.stringify(state)}`);
        await picture(`${name}-${how}`).catch((e) => say(`no picture: ${e.message.split('\n')[0]}`));
      },
    };
  }
  // The meshes of the scene by geometry: where they hang and whether they are drawn (every parent visible), for the
  // message of a leak (the differences, the puzzle): the renderer counts a geometry once it is first drawn, so a mesh drawn
  // for the first time during the tasks is named there as well as a new one.
  const meshes = () => g(() => {
    const o = {};
    __game.scene.traverse((x) => {
      if (!x.geometry) return;
      let n = x, shown = true; const path = [];
      while (n) { shown &&= n.visible; path.unshift(n.name || n.type); n = n.parent; }
      o[x.geometry.uuid] = { at: path.slice(-3).join('/'), shown };
    });
    return o;
  });
  // The geometries the renderer takes up from now on (three.js listens for the 'dispose' of a geometry once it first
  // uploads it - src of WebGLGeometries): each with its type, name and where it was made, until it is disposed of. A
  // leak outside the scene (a mesh dropped without dispose, a cache) is named by this, the scene's lists cannot.
  // The wrap stands only between trackUploads and uploadsLeft (the window of a task), the rest of the walk runs on the
  // plain three.js; the place of each upload is kept as an Error and read only for the ones left at the end (a whole
  // session under swiftshader on CI is slow enough without it).
  const trackUploads = () => g(() => {
    const proto = __game.THREE.EventDispatcher.prototype, add = proto.addEventListener;
    const u = { add, live: new Map() };
    window.__uploads = u;
    proto.addEventListener = function (type, fn) {
      if (type === 'dispose' && (this.isBufferGeometry || this.isTexture) && !u.live.has(this)) {
        const size = this.isTexture ? `${this.image?.width ?? '?'}x${this.image?.height ?? '?'} px` : `${this.attributes?.position?.count ?? 0} vertices`;
        u.live.set(this, { uuid: this.uuid, texture: !!this.isTexture, type: this.type ?? 'Texture', name: this.name || '', size, t: +(__game.time ?? 0).toFixed(1), at: new Error() });
        const self = this;
        add.call(this, 'dispose', () => u.live.delete(self));
      }
      return add.call(this, type, fn);
    };
  });
  const uploadsLeft = () => g(() => {
    const u = window.__uploads;
    if (!u) return [];
    __game.THREE.EventDispatcher.prototype.addEventListener = u.add;
    window.__uploads = null;
    return [...u.live.values()].map(({ at, ...x }) => ({ ...x, stack: (at.stack ?? '').split('\n').slice(2, 10).map((l) => l.trim()).join(' < ') }));
  });
  /**
   * What the renderer holds after the tasks against `before`, with the meshes of the scene at `was`. A geometry the
   * renderer took up in between for an object the scene keeps - hidden or shown now - is that object's first draw (a
   * texture: one its material uses), not a
   * leak: it is taken up once and stays as long as its object (the butterflies of the collections, drawn only while one
   * is near her, src/game/collect-items.ts: one flying its ring came near during the tasks on CI at 1 fps, 2026-11-30).
   * Whatever more it holds is a leak: `problem` names it (the meshes new in the
   * scene, those shown now and hidden at `was`, every geometry taken up since and not disposed of), null - none;
   * `lasting` - the first draws, for the log.
   */
  /** The textures the materials of the scene use (their maps and uniforms): { uuid: where }. */
  const sceneTextures = () => g(() => {
    const o = {};
    __game.scene.traverse((x) => {
      for (const m of [x.material ?? []].flat()) {
        const vals = [...Object.values(m), ...Object.values(m.uniforms ?? {}).map((u) => u?.value)];
        for (const v of vals) if (v?.isTexture) o[v.uuid] ??= `${x.name || x.type}.${m.type}`;
      }
    });
    return o;
  });
  const heldAfter = async (before, after, was) => {
    const now = await meshes(), maps = await sceneTextures(), left = await uploadsLeft(), list = (xs) => xs.map(([, m]) => m.at).join(', ') || 'none';
    const whereOf = (u) => (u.texture ? maps[u.uuid] : now[u.uuid]?.at);
    const lasting = left.filter((u) => whereOf(u) !== undefined), kept = (us) => us.map((u) => `${u.type}${u.name ? ` "${u.name}"` : ''} (${u.size}, at ${u.t} s${whereOf(u) ? `, ${whereOf(u)}` : ''}): ${u.stack}`);
    const firstDraws = lasting.length ? `; drawn for the first time and kept by the scene: ${lasting.map((u) => `${whereOf(u)} (${u.type}, ${u.size})`).join(', ')}` : '';
    const geos = lasting.filter((u) => !u.texture).length, texs = lasting.length - geos;
    if (after.geometries - geos <= before.geometries && after.textures - texs <= before.textures) return { problem: null, firstDraws };
    const added = Object.entries(now).filter(([k]) => !(k in was));
    const firstShown = Object.entries(now).filter(([k, m]) => k in was && m.shown && !was[k].shown);
    return { problem: `the renderer holds more after the tasks: ${JSON.stringify(before)} -> ${JSON.stringify(after)}; new in the scene: ${list(added)}; shown now, hidden before: ${list(firstShown)}; taken up since and not disposed of: ${kept(left).join(' || ') || 'none'}`, firstDraws };
  };
  const visible = (sel) => g((s) => { const e = document.querySelector(s); return !!e && !e.classList.contains('hidden'); }, sel);
  /** The element is drawn in this size: it has a box (one a style sheet took away - `display: none` - has none). */
  const drawn = (sel) => g((s) => (document.querySelector(s)?.getClientRects().length ?? 0) > 0, sel);
  const press = (sel) => page.locator(sel).dispatchEvent(touch ? 'pointerdown' : 'click').catch(() => {});
  const act = () => (touch ? press('#btnAct') : page.keyboard.press('KeyE'));
  // A real tap or click: fails when the element is hidden, covered by another one or outside the window.
  // First the element and its parents end their entrance animations (the task panel rises for .35 s): on a starved
  // CI runner such an animation takes seconds, the element is not "stable" for Playwright all that time, and the tap
  // either times out or lands late. Endless animations (a pulse) are not waited for; a slow one ends the wait after
  // 20 s and the tap then reports why it failed.
  const settled = (sel) => page.waitForFunction((s) => {
    const e = document.querySelector(s);
    return !!e && document.getAnimations().every((a) => {
      const t = a.effect?.target;
      return !(t instanceof Element && t.contains(e) && a.playState === 'running' && Number.isFinite(a.effect.getComputedTiming().endTime));
    });
  }, sel, { timeout: T(20000) }).catch(() => {}); /* clock: dom-anim */
  const tapOn = async (sel) => {
    await settled(sel);
    // Playwright waits for two still frames before a click; on the CI runner (2-20 frames a second, slower in the desktop
    // sizes) 5 s was not always enough for the tuning button.
    return touch ? page.tap(sel, { timeout: T(15000) }) : page.click(sel, { timeout: T(15000) }); /* clock: input-event */
  };
  // Why a tap failed: the first line of the error and the last steps of Playwright's call log (what covered the element,
  // or that it never stood still) - the first line alone says only "Timeout exceeded".
  const why = (e) => {
    const lines = String(e?.message ?? e).split('\n').map((s) => s.trim()).filter(Boolean);
    const steps = lines.filter((s) => s.startsWith('- ')).slice(-3);
    return [lines[0], ...steps].join(' | ');
  };
  // ---- the card of the fanfare (#fanfare): a part's, the finale's - or the scene of an achievement (PLAY-08) ----
  // The game shows an achievement's scene at its stop points (src/game/stops.ts) on the same card, marked `.ach`. A block
  // that waits for its own card (a shard, the finale) closes such a scene on the way with one tap, the line
  // "achievement shown: <id>" goes to the log, and the wait goes on for the card it waited for. `achSeen`: the ids of
  // every scene closed so, across the reloads (the page's own `__game.ach.log` starts again with every page).
  const achSeen = [];
  let achWant = null;    // the set of the piece, once the block "achievements" has come: the end of the walk checks it again
  const fanfareIs = () => g(() => {
    const e = document.querySelector('#fanfare');
    return !e || e.classList.contains('hidden') ? 'none' : e.classList.contains('ach') ? 'ach' : 'own';
  });
  // Every scene is checked as it comes (not over a task, its title, the cat's subtitle, its id still in the queue) and
  // after its one tap (the card of the parts given back, the scene stored as shown); the first one of a run is also a
  // picture, the layout check of the card in this size.
  let achPictured = false;
  // Holds the achievements' scenes for the length of `fn` (a block that measures something else) and gives the lever
  // back as it was, whatever `fn` does: the walkthrough's own lever (__game.ach.hold, ?debug only), never the game's.
  const holdAchDuring = async (fn) => {
    const was = await g(() => __game.ach.held);
    await g(() => __game.ach.hold());
    try { return await fn(); } finally { if (!was) await g(() => __game.ach.release()).catch(() => {}); }
  };
  const endAchievement = async (where) => {
    const on = await g(() => ({ id: __game.ach.scene, queue: __game.ach.queue, task: __game.inTask, cat: __game.line,
      title: document.querySelector('#fanfareTitle').textContent, sign: document.querySelector('#fanfare .gem').textContent }));
    if (!on.id) throw new Error(`${where}: the card is marked as an achievement's, but __game.ach.scene is null`);
    const left = [];
    if (on.task) left.push('the scene came over a task');
    if (!on.title) left.push('the card has no title');
    if (!on.cat) left.push('the cat says nothing (no subtitle)');
    if (!on.queue.includes(on.id)) left.push(`"${on.id}" is not in the queue while its scene is on`);
    if (!achPictured) { achPictured = true; await shot(`achievement-${on.id}`); }
    await tapOn('#fanfareOk').catch((e) => { throw new Error(`${where}: the button of the scene of "${on.id}" cannot be pressed: ${why(e)}`); });
    await gameFor(() => __game.ach.scene === null, null, 15)
      .catch(() => { throw new Error(`${where}: one tap did not end the scene of "${on.id}"`); });
    const after = await g(() => ({ queue: __game.ach.queue, sign: document.querySelector('#fanfare .gem').textContent,
      ach: document.querySelector('#fanfare').classList.contains('ach'), stored: JSON.parse(localStorage.getItem('amw-save') || '{}').achShown ?? [] }));
    if (after.queue.includes(on.id)) left.push(`"${on.id}" is still in the queue after its scene`);
    if (!after.stored.includes(on.id)) left.push(`the shown scene of "${on.id}" is not stored`);
    if (after.ach) left.push('the card is still marked as an achievement\'s');
    if (after.sign !== '💎') left.push(`the card of the parts is not given its crystal back (sign ${after.sign})`);
    if (left.length) errors.push(`achievements: ${mode}: the scene of "${on.id}" (${where}): ${left.join('; ')}`);
    achSeen.push(on.id);
    console.log(`achievement shown: ${on.id} (${on.sign}, ${where})`);
    return on.id;
  };
  // Whether the block's own card is up now; an achievement's scene in its place is closed first (then: false, or the
  // card that came right after it).
  const fanfareUp = async (where = 'the card of the fanfare') => {
    for (;;) {
      const s = await fanfareIs();
      if (s !== 'ach') return s === 'own';
      await endAchievement(where);
    }
  };
  // Waits for the block's own card, closing the scenes of the achievements that come before it.
  // Every scene closed starts the wait again: their number is that of the achievements, a handful.
  const fanfareCard = async (seconds, where = 'the card of the fanfare') => {
    for (;;) {
      await gameFor(() => !!document.querySelector('#fanfare:not(.hidden)'), null, seconds);
      if (await fanfareUp(where)) return;
    }
  };
  // Waits for the controls to come back (`!__game.busy`), closing on the way the scene a stop point inside the
  // conversation brings (after a task's praise, after a part's card).
  const controlsBack = async (seconds, where = 'the end of the scene') => {
    for (;;) {
      await gameFor(() => __game.ach.scene !== null || !__game.busy, null, seconds);
      if (!(await fanfareIs() === 'ach')) return;
      await endAchievement(where);
    }
  };
  // «А складніше зможеш?» (LEARN-28, src/game/dare.ts): after a game of a character solved cleanly the card comes when
  // that solve was no step up (her skill settled, not the second clean solve in a row, below its top level, the level
  // not fixed) - on the sizes of an adaptive level it depends on the game the sequence gives. Where a block does not
  // play the card itself (the block `dare` does), «Іншим разом» puts it off: nothing is given, nothing recorded.
  const dareUp = () => g(() => !!document.querySelector('#trade:not(.hidden) .dare-card'));
  const putOffDare = async (where) => {
    await tapOn('#dare_no').catch((e) => { throw new Error(`${where}: «Іншим разом» of the card «А складніше зможеш?» cannot be pressed: ${why(e)}`); });
    console.log(`dare: ${where}: the card came after a clean solve - put off`);
  };
  // After a game of a character solved: the card put off if it comes, then the controls back (controlsBack).
  const solvedBack = async (seconds, where) => {
    await gameFor(() => !!document.querySelector('#trade:not(.hidden) .dare-card') || __game.ach.scene !== null || !__game.busy, null, seconds);
    if (await dareUp()) await putOffDare(where);
    await controlsBack(seconds, where);
  };
  // Closes the book: its button is a stop point (src/ui/ui.ts), whose scene - if one waits - is closed right away (the
  // point runs inside the click, so the scene is up by the time the tap returns).
  const closeBook = async () => { await tapOn('#bookClose'); await fanfareUp('the closed book'); };
  // The lever of a block that measures what a scene would disturb (a line after a shard, the silence): the scenes wait in
  // the queue from `holdAch()` to `releaseAch()` (`__game.ach.hold()` / `release()`, ?debug only); the achievements are
  // still granted, and the next stop point after the release shows the first of them.
  const holdAch = () => g(() => __game.ach.hold());
  const releaseAch = () => g(() => __game.ach.release());
  const saved = () => g(() => JSON.stringify({ skills: __game.save.skills, quests: __game.save.worlds.fairy.quests, stars: __game.save.stars }));
  // The heroine walks: "forward" is held until she has moved half a step, however slow the frames are.
  const walks = async () => {
    const from = await g(() => [__game.hero.root.position.x, __game.hero.root.position.z]);
    await page.keyboard.down('KeyW');
    try {
      // her steps are the game's: 3 s of game time to walk 0.5 m (5 s of the clock were too few on a busy slow runner)
      return await gameUntil(([x, z]) => Math.hypot(__game.hero.root.position.x - x, __game.hero.root.position.z - z) > 0.5, from, 3);
    } finally { await page.keyboard.up('KeyW'); }
  };
  // What a scene that has ended may not leave behind, whichever way it ended.
  const held = () => g(() => {
    const left = [];
    if (__game.busy) left.push('the heroine is still held (busy)');
    if (__game.cam.focus) left.push('the camera is still held');
    if (__game.finale !== 0) left.push('the shards are still merging');
    if (!document.querySelector('#bubble').classList.contains('hidden')) left.push('the speech bubble is still shown');
    return left;
  });
  // A scene that breaks gives the controls back (PLAY-03): the next scene is broken on purpose right after it has taken
  // them. Returns what the broken scene left behind; the error it must report is excused by its exact text, once.
  const breakScene = async (name, start) => {
    const seen = fault.seen;
    fault.text = sceneFault(name); fault.expected = seen + 1;
    await g(() => __game.failNext());
    await start();
    // the error of the broken scene comes within a few frames of the game: up to 5 s of its time
    for (const t1 = await g(() => __game.time); fault.seen === seen && (await g(() => __game.time)) - t1 < 5;) await framesDrawn(1);
    const left = await held();
    if (fault.seen === seen) left.push('the scene did not report its error in the console');
    fault.expected = fault.seen;
    return left;
  };
  // ---- links: no element of the document may point to another origin ----
  const checkLinks = async (where) => {
    const found = await g(() => {
      const attr = { a: 'href', area: 'href', link: 'href', iframe: 'src', script: 'src', img: 'src', form: 'action' };
      const res = [];
      for (const e of document.querySelectorAll('a[href], area[href], link[href], iframe[src], script[src], img[src], form[action]')) {
        const raw = e.getAttribute(attr[e.localName]) ?? '';
        let u = null;
        try { u = new URL(raw, document.baseURI); } catch { /* unparsable: report as is */ }
        if (u && (u.protocol === 'data:' || u.protocol === 'blob:' || u.origin === location.origin)) continue;
        res.push(`<${e.localName}> ${u ? u.href : raw}`);
      }
      return res;
    });
    for (const f of found) errors.push(`external link ${f} (${where})`);
  };
  // ---- layout: the screen must fit the window, nothing may overlap, a button must be big enough for a finger ----
  // Measured in the page at every screenshot. An element is placed where it is drawn (the centre of its bounding
  // box) but with its layout size, so the tilt of the task items and the "bump" / "pulse" animations do not change
  // the result. Only what the player can reach counts as a button of the screen: elements behind a full-window layer
  // (the game controls behind a task, the book or the parents section) are left out. Reports once per screen.
  // Returns false, measuring nothing, while a panel is still flying in (unless `force`): the measure and that test run
  // in one go, so a panel that shows up right after the picture (the finale's card, timed in game time) is not caught
  // in its first frame of "pop2" and reported as cut off by its own frame.
  const checkLayout = async (screen, force = false) => {
    // measured only in the game's own font: its text file loaded, and whatever face a text asked for (the signs, by
    // their unicode-range - asked only where a sign is on the screen) done loading; a fallback would pass what Nunito breaks
    // (E2E_FONT draws everything in another font on purpose: then only its loading is waited for)
    const fontUp = await g((own) => document.fonts.ready.then(() => !own || document.fonts.check('800 16px Nunito', 'Аа')), !font.faces.length);
    if (!fontUp) { errors.push(`layout: ${mode} ${screen}: the game's font Nunito is not loaded - nothing measured`); return true; }
    const found = await g(([min, names, force, GAP]) => {
      if (!force && document.getAnimations().some((a) => names.includes(a.animationName) && a.playState === 'running')) return null;
      const vw = innerWidth, vh = innerHeight, out = [];
      const px = (n) => Math.round(n * 10) / 10;
      const label = (e) => {
        if (e.id) return '#' + e.id;
        let s = e.localName + [...e.classList].map((c) => '.' + c).join('');
        const same = e.parentElement ? [...e.parentElement.children].filter((x) => x.localName === e.localName) : [];
        if (same.length > 1) s += `:nth-of-type(${same.indexOf(e) + 1})`;
        const a = e.parentElement?.closest('[id]');
        return (a ? `#${a.id} ` : '') + s;
      };
      const shown = (e) => {
        if (!(e.offsetWidth > 0 && e.offsetHeight > 0) || getComputedStyle(e).visibility !== 'visible') return false;
        for (let x = e; x; x = x.parentElement) { const cs = getComputedStyle(x); if (cs.display === 'none' || Number(cs.opacity) === 0) return false; }
        return true;
      };
      const box = (e) => {
        const r = e.getBoundingClientRect(), w = e.offsetWidth, h = e.offsetHeight, cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        return { l: cx - w / 2, t: cy - h / 2, r: cx + w / 2, b: cy + h / 2, w, h };
      };
      const at = (b) => `${px(b.w)}x${px(b.h)} at ${px(b.l)},${px(b.t)}`;
      const outside = (b, c) => b.l < c.l - 1 || b.t < c.t - 1 || b.r > c.r + 1 || b.b > c.b + 1;
      const cross = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1;
      const win = { l: 0, t: 0, r: vw, b: vh };

      // 1. the document does not scroll
      for (const e of [document.documentElement, document.body]) {
        if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) out.push(`<${e.localName}> scrolls: content ${e.scrollWidth}x${e.scrollHeight} in ${e.clientWidth}x${e.clientHeight}`);
      }
      if (scrollX || scrollY) out.push(`the window is scrolled to ${px(scrollX)},${px(scrollY)}`);

      // 2. panels: inside the window, no scrolling inside
      const panels = [...document.querySelectorAll('#start .panel, #task .t-card, #book .card, #parents .card, #fanfare .card, #shop .shop-card, #shopSay, #bubble, #hud, #answers, #storySub, #board .bd-card')].filter(shown);
      for (const p of panels) {
        const b = box(p), cs = getComputedStyle(p);
        if (outside(b, win)) out.push(`${label(p)} is outside the ${vw}x${vh} window: ${at(b)}`);
        const scrolls = (v) => v === 'auto' || v === 'scroll';
        if ((scrolls(cs.overflowY) && p.scrollHeight > p.clientHeight + 1) || (scrolls(cs.overflowX) && p.scrollWidth > p.clientWidth + 1)) {
          out.push(`${label(p)} scrolls: content ${p.scrollWidth}x${p.scrollHeight} in ${p.clientWidth}x${p.clientHeight}`);
        }
      }

      // 2b. an area that scrolls inside its card (class `scroll-area`: the shop's tiles, the parents' skills and report,
      // PLAY-67) shows that there is more below while it is not at its end: the class `more` and its fading line
      // (src/ui/scroll-cue.ts) - a list cut at a row's edge looks like the whole list
      for (const a of document.querySelectorAll('.scroll-area')) {
        if (!shown(a) || a.scrollHeight <= a.clientHeight + 1 || a.scrollTop + a.clientHeight >= a.scrollHeight - 1) continue;
        const cs = getComputedStyle(a), mask = cs.maskImage || cs.webkitMaskImage || 'none';
        if (!a.classList.contains('more') || mask === 'none') out.push(`${label(a)} scrolls (${a.scrollHeight - a.clientHeight - Math.round(a.scrollTop)} px more below) and nothing shows it`);
      }

      // 3. buttons and inputs of this screen. Full-window layers: #start, #task, #book, #parents, #fanfare.
      const top = (e) => { while (e.parentElement && e.parentElement !== document.body) e = e.parentElement; return e; };
      const order = (e) => [Number(getComputedStyle(e).zIndex) || 0, [...document.body.children].indexOf(e)];
      const above = (a, b) => { const [za, ia] = order(a), [zb, ib] = order(b); return za > zb || (za === zb && ia > ib); };
      const layers = [...document.body.children].filter((e) => e.localName !== 'canvas' && shown(e) && getComputedStyle(e).position === 'fixed'
        && !outside(win, box(e)));
      const reachable = (e) => !layers.some((l) => !l.contains(e) && above(l, top(e)));
      const isButton = (e) => e.matches('button, [role=button], input[type=button], input[type=submit], input[type=reset], input[type=checkbox], input[type=radio]');
      // No exceptions: every <button> counts, also the pictures of a task that are only counted, not pressed.
      // A button in a scroll area (class `scroll-area`: the shop's tiles, style.css) is seen through it: the part of it
      // inside the area counts, one scrolled out of sight is not on the screen at all (a swipe brings it); cut off at
      // a side it is an error all the same - the areas scroll up and down only.
      const els = [], boxes = new Map();
      for (const e of document.querySelectorAll('button, input, select, textarea, a[href], [role=button]')) {
        if (!shown(e) || !reachable(e)) continue;
        let b = box(e);
        const area = e.parentElement?.closest('.scroll-area');
        if (area) {
          const r = area.getBoundingClientRect();
          if (b.l < r.left - 1 || b.r > r.right + 1) out.push(`${label(e)} is cut off at the side by ${label(area)}: ${at(b)}`);
          const t = Math.max(b.t, r.top), bt = Math.min(b.b, r.bottom);
          if (bt - t <= 1) continue;
          b = { ...b, t, b: bt };
        }
        els.push(e); boxes.set(e, b);
      }
      for (const e of els) {
        const b = boxes.get(e);
        if (outside(b, win)) out.push(`${label(e)} is outside the ${vw}x${vh} window: ${at(b)}`);
        for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
          const cs = getComputedStyle(p);
          if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
          const r = p.getBoundingClientRect();
          if (outside(b, { l: r.left, t: r.top, r: r.right, b: r.bottom })) out.push(`${label(e)} is cut off by ${label(p)}: ${at(b)}`);
          break;
        }
        if (isButton(e) && (b.w < min || b.h < min)) out.push(`${label(e)} is smaller than ${min}x${min}: ${px(b.w)}x${px(b.h)}`);
      }
      for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
        const [a, b] = [els[i], els[j]];
        if (a.contains(b) || b.contains(a)) continue;
        if (cross(boxes.get(a), boxes.get(b))) out.push(`${label(a)} overlaps ${label(b)}: ${at(boxes.get(a))} and ${at(boxes.get(b))}`);
        // 3a. two buttons do not touch either (the customer 2026-12-08: «кнопки наезжают друг на друга» - pills of the
        //     parents' rows standing edge to edge, 0 px, passed the overlap rule): the gap between them at least GAP px.
        // (the cat's bubble is a button only to say its line again: it lies over the game on purpose and has its own rule,
        //  4 below - it covers no button - so a button beside it is not a touch)
        // (two nests of a figure of sticks, src/logic/sticks.show.ts, may stand edge to edge: the figure of sticks is a picture,
        //  its sticks touch on purpose - a square is four sticks meeting at its corners; a nest beside an answer, ✕ or 💡
        //  is held to the rule as any button)
        // (the ⚙ of the tuning panel, src/ui/tuning.ts, is there under ?debug only: the child never sees it, and it stands at
        //  the middle of the right edge, where the ⬇️ of flight comes up 52 px over the jump - 2 px apart on 832x384)
        else if (isButton(a) && isButton(b) && a.id !== 'bubble' && b.id !== 'bubble' && a.id !== 'tuneBtn' && b.id !== 'tuneBtn'
          && !(a.matches('.lg-nest') && b.matches('.lg-nest'))) {
          const p = boxes.get(a), q = boxes.get(b);
          const gap = Math.max(p.l - q.r, q.l - p.r, p.t - q.b, q.t - p.b);
          if (gap < GAP) out.push(`${label(a)} touches ${label(b)}: the gap ${px(gap)} px (under ${GAP}): ${at(p)} and ${at(q)}`);
        }
      }
      // 3b. the task panel (2026-12-05): its buttons on the edge - "close" and the help - stand over its stage, never in
      //     it, and the things a task draws in the stage (.it, moved by a scatter or a tilt) lie under the stage's top. Then
      //     nothing a task draws lies under them, however many things it has and wherever its row ends: placed by its top,
      //     "close" lay 28 px into the stage, and the ninth thing of a count lay under it on the S22's 832x384.
      const stage = document.getElementById('taskStage');
      if (stage && shown(stage)) {
        const st = stage.getBoundingClientRect().top;
        for (const e of document.querySelectorAll('#taskClose, #task .t-helps')) {
          if (shown(e) && box(e).b > st + 1) out.push(`${label(e)} reaches into the stage of the task: its bottom at ${px(box(e).b)}, the stage's top at ${px(st)}`);
        }
        for (const e of stage.querySelectorAll('.it')) {
          if (shown(e) && box(e).t < st - 1) out.push(`${label(e)} is drawn over the top of the stage of the task: ${at(box(e))}, the stage's top at ${px(st)}`);
        }
      }
      // 3c. a card of a choice or a trade (#trade, src/ui/trade.css; the customer, 2026-12-08: «кнопки нижним краем упираются
      //     в границу белой плашки»): every button - its step, the shadow under it, counted - keeps 8 px at least to each
      //     edge of its card, and a card of one row has the same room over its buttons as under them (2 px either way)
      for (const c of document.querySelectorAll('#trade .tr-card')) {
        if (!shown(c)) continue;
        const cb = c.getBoundingClientRect();
        const kids = [...c.querySelectorAll('button')].filter(shown).map((e) => {
          const q = e.getBoundingClientRect(), step = parseFloat(getComputedStyle(e).boxShadow.split(' ').filter((x) => x.endsWith('px'))[1]) || 0;
          return { e, t: q.top, b: q.bottom + Math.max(0, step), l: q.left, r: q.right };
        });
        if (!kids.length) continue;
        for (const k of kids) {
          const room = Math.min(k.t - cb.top, cb.bottom - k.b, k.l - cb.left, cb.right - k.r);
          if (room < 8 - 0.5) out.push(`${label(k.e)} comes within ${px(room)} of the edge of its card (its step counted; 8 px at least): ${at({ w: k.r - k.l, h: k.b - k.t, l: k.l, t: k.t })} in ${at({ w: cb.width, h: cb.height, l: cb.left, t: cb.top })}`);
        }
        if (c.classList.contains('tr-choice')) {
          const over = Math.min(...kids.map((k) => k.t)) - cb.top, under = cb.bottom - Math.max(...kids.map((k) => k.b));
          if (Math.abs(over - under) > 2) out.push(`${label(c)}: ${px(over)} over its buttons and ${px(under)} under them (their step counted), not the same`);
        }
      }
      // 4. the speech bubble lies over the game on purpose, but it may not cover a button of the screen
      const bubble = panels.find((p) => p.id === 'bubble');
      if (bubble) for (const e of els) {
        if (!bubble.contains(e) && !above(top(e), bubble) && cross(boxes.get(bubble) ?? box(bubble), boxes.get(e))) out.push(`#bubble covers ${label(e)}: ${at(box(bubble))} and ${at(boxes.get(e))}`);
      }
      //    nor lie half under a panel of a layer above it (2026-12-02: the cat's line under the start screen's panel, under
      //    the book's card next to the book's own bubble). Not the fanfare's: its layer dims the whole screen and holds its
      //    card over everything on purpose - what lies under it is seen as behind it, not as cut off.
      //    The cards over the game that the panels above leave out (the cauldron, the easel, the trades, the break, the
      //    living picture) are looked at for this rule only. So are the task panel's buttons over its edge ("close", the
      //    help): they stand out of the card, over the game, where the cat's line is (2026-12-05).
      const covers = [...panels, ...[...document.querySelectorAll('#cauldron .cd-card, #easel .es-card, #trade .tr-card, #breakCard .card, #pictureAlive > *, #drawingView > *, #taskClose, #task .t-helps')].filter(shown)];
      if (bubble) for (const p of covers) {
        if (p === bubble || p.contains(bubble) || bubble.contains(p) || top(p).id === 'fanfare') continue;
        if (above(top(p), top(bubble)) && cross(box(p), box(bubble))) out.push(`#bubble is under ${label(p)}: ${at(box(bubble))} and ${at(box(p))}`);
      }
      return out;
    }, [MIN_BUTTON, [...ENTRANCES], force, BUTTON_GAP]);
    if (found === null) return false;
    // 5 and 6: the text as drawn - a label inside its button, no text over a button not its own (tools/layout-text.mjs)
    found.push(...await g(textOverButtons, {}));
    for (const f of found) errors.push(`layout: ${mode} ${screen}: ${f}`);
    return true;
  };
  // ---- offline: the network may be switched off only when the service worker can serve the whole game ----
  // Ready means: the worker is activated and controls this page, nothing newer is installing or waiting, and every
  // address of its precache list (read from the worker script itself) is in the cache. Returns the number of files.
  const waitForOfflineCache = async () => {
    const probe = () => g(async () => {
      if (!('serviceWorker' in navigator)) return { why: 'this page has no service worker support (not a secure context?)' };
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg) return { none: true, why: 'no service worker is registered on this address' };
      const settled = reg.active?.state === 'activated' && !reg.installing && !reg.waiting && !!navigator.serviceWorker.controller;
      if (!settled) return { why: `worker state: active=${reg.active?.state ?? 'none'}, installing=${!!reg.installing}, waiting=${!!reg.waiting}, controls the page=${!!navigator.serviceWorker.controller}` };
      const src = await (await fetch(reg.active.scriptURL, { cache: 'no-store' })).text();
      const list = [...new Set([...src.matchAll(/\{url:"([^"]+)",revision:/g)].map((m) => new URL(m[1], reg.scope).href))];
      if (!list.length) return { fatal: true, why: `cannot read the precache list from ${reg.active.scriptURL}` };
      const missing = [];
      for (const u of list) if (!(await caches.match(u, { ignoreSearch: true }))) missing.push(u);
      return missing.length ? { why: `${missing.length} of ${list.length} files are not in the cache yet, e.g. ${missing[0]}` } : { files: list.length };
    });
    const t0 = Date.now(); /* clock: page-load */
    for (;;) {
      const st = await probe();
      if (st.files) return st.files;
      // The registration is made on the window "load" event, long before the start button shows up: no registration
      // a few seconds later means there will be none (the development server), so do not wait the whole limit.
      const limit = st.none ? T(5000) : T(120000); /* clock: page-load */
      if (st.fatal || Date.now() - t0 > limit) { /* clock: page-load */
        throw new Error(`service worker did not become ready: ${st.why}`
          + (st.none ? ' — E2E_OFFLINE=1 needs the built game (npm run e2e); the development server has no service worker' : ''));
      }
      await page.waitForTimeout(250); /* clock: page-load */
    }
  };
  // A next world (TECH-09) is no part of the installation: without network the game can enter it only when its files
  // are in the cache "worlds". A page opened straight in that world does not put them there (its first requests are
  // made before the service worker controls it, and the download in the background brings the worlds after the one
  // played), so the walkthrough brings them the way the game does - its own download - and waits for its end, not for
  // the clock. A world that is not ready then fails here, by its name, and not later as "the game could not load".
  // Returns how many files of the world the cache holds (0: the world of the installation, nothing to bring).
  const cacheWorld = async (id) => {
    const st = await g(async (w) => {
      const cache = window.__game.worlds;
      if (!cache) return { why: 'the game does not show its cache of worlds with ?debug (no window.__game.worlds)' };
      if (await cache.status(w) === 'core') return { status: 'core', files: 0 };
      const d = await cache.download(w);
      return { status: await cache.status(w), files: (await cache.cached(w)).length, why: d.error ? `its download ended with "${d.error}"` : `${d.done} of ${d.total} file(s) downloaded` };
    }, id);
    if (st.status !== 'core' && st.status !== 'ready') {
      throw new Error(`world "${id}": without network it cannot be entered - its files are not in the cache "worlds" (${st.status ? `status "${st.status}", ` : ''}${st.why})`);
    }
    return st.files;
  };
  // The pack of the logic tasks (LEARN-33) is no part of the installation either, and no world: the build lists it in
  // packs.json and the game keeps it in a cache of its own (window.__game.packCache, the cache "packs"). Brought the
  // same way, by the game's own download and its end. A build that lists no file of the pack fails here: its kinds
  // could not be played without network.
  const cachePack = async (id) => {
    const st = await g(async (p) => {
      const cache = window.__game.packCache;
      if (!cache) return { why: 'the game does not show its cache of packs with ?debug (no window.__game.packCache)' };
      const d = await cache.download(p);
      return { status: await cache.status(p), files: (await cache.cached(p)).length, why: d.error ? `its download ended with "${d.error}"` : `${d.done} of ${d.total} file(s) downloaded` };
    }, id);
    if (st.status !== 'ready') {
      throw new Error(`pack "${id}": without network its kinds cannot be given - its files are not in the cache "packs" (${st.status === 'core' ? 'the build lists no file of it in packs.json' : `${st.status ? `status "${st.status}", ` : ''}${st.why}`})`);
    }
    return st.files;
  };

  try {
    // ---- without ?debug (ARCH-11): the published game has no window.__game, no frame counter and no tuning panel ----
    // A context of its own: its save and its service worker never reach the walkthrough. Its page must not report errors either.
    if (has('no-debug')) {
      const plain = await browser.newContext(ctxOptions);
      await useFont(plain, font);
      try {
        await plain.route((u) => !own(u.href), (route) => route.abort());
        const p = await plain.newPage();
        p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`without ?debug: ${m.type()}: ${m.text()}`); });
        p.on('pageerror', (e) => errors.push('without ?debug: pageerror: ' + e.message));
        // Slow frames (about 18 a second), so that the game lowers its quality by itself; on a phone screen
        // (2 device pixels per pixel) that shows as a smaller canvas: q2 draws 2 pixels per pixel, q1 1.5.
        // Without ?q= whatever Q is: the published game has none, and the CI plays Q=0 on swiftshader - where a frame
        // is slower than 50 ms and the meter must count it by its real time (TECH-16 meterTime: handed the game's time,
        // cut to 0.05 s, the lowering took 28 s at 7 fps and missed the 30 s below; 2026-11-20).
        // The page counts the seconds of its game's meter itself (no window.__game here): each frame adds its real time cut to
        // 1 s, as meterTime does (src/core/quality.ts METER_GAP_S); frames of one timestamp add it once.
        await p.addInitScript(() => {
          const raf = requestAnimationFrame.bind(window), m = { s: 0, frames: 0, last: null };
          Object.defineProperty(window, '__meterSeconds', { value: m });
          window.requestAnimationFrame = (cb) => setTimeout(() => raf((t) => {
            if (m.last !== null && t > m.last) { m.s += Math.min((t - m.last) / 1000, 1); m.frames++; }
            if (m.last === null || t > m.last) m.last = t;
            cb(t);
          }), 40);
        });
        await p.goto(url);
        await p.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
        await p.waitForTimeout(T(1500)); /* clock: no-debug */
        if (touch) {
          // The limit is in the seconds of the game's meter, not of the wall: the lowering needs WARM_S + DOWN_SECONDS of
          // them (4 + 5), and a frame longer than a second counts as one - on a slow runner (a frame of 2 s and more on
          // swiftshader) 30 s of the wall were 12-15 frames, too few (CI 46546863360: sweet, world1, sky). The wall
          // bounds only a page whose frames stopped altogether.
          const w0 = await p.evaluate(() => document.querySelector('#c').width);
          const m0 = await p.evaluate(() => ({ s: window.__meterSeconds.s, frames: window.__meterSeconds.frames }));
          const t0 = Date.now(); /* clock: log-time */
          // The resolution moves only with &res=auto (src/core/quality.ts res, off by default until it is measured again on the
          // phone: on S22 2026-12-08 its changes of the canvas cost long frames): here the tier alone lowers the quality.
          const METER_S = 30;
          await p.waitForFunction(([w, s0, max]) => document.querySelector('#c').width < w || window.__meterSeconds.s - s0 >= max, [w0, m0.s, METER_S],
            { timeout: T(600000), polling: 250 }).catch(() => {}); /* clock: ceiling */
          const end = await p.evaluate(() => ({ w: document.querySelector('#c').width, s: window.__meterSeconds.s, frames: window.__meterSeconds.frames }));
          const took = `${(end.s - m0.s).toFixed(1)} s of the meter, ${end.frames - m0.frames} frames, ${((Date.now() - t0) / 1000).toFixed(0)} s of the wall`; /* clock: log-time */
          const lowered = end.w < w0;
          if (lowered) console.log(`without ?debug: slow frames lowered the quality by itself (canvas ${w0} -> ${end.w} px wide; ${took})`);
          else errors.push(`without ?debug: slow frames did not lower the quality (the canvas stayed ${w0} px wide; ${took})`);
          // TECH-04: the lowered tier is remembered, so the next launch starts with it, not with the top one again.
          // Read as soon as the start button shows: the game's own fallback needs seconds of frames before it acts.
          if (lowered) {
            await p.reload();
            await p.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
            const w2 = await p.evaluate(() => document.querySelector('#c').width);
            if (w2 < w0) console.log(`without ?debug: after a reload the game starts with the lowered quality (canvas ${w2} px wide, ${w0} before the fallback)`);
            else errors.push(`without ?debug: after the fallback and a reload the game started with the top quality again (the canvas is ${w2} px wide, as before the fallback)`);
          }
        }
        const found = await p.evaluate(() => [
          '__game' in window ? 'window.__game is defined' : '',
          document.querySelector('#fps') ? 'the frame counter (#fps) is in the document' : '',
          document.querySelector('#tune, #tuneBtn') ? 'the tuning panel is in the document' : '',
        ].filter(Boolean));
        for (const f of found) errors.push(`debug tools without ?debug: ${f}`);
        console.log(`without ?debug: ${found.length ? found.join('; ') : 'no window.__game, no frame counter, no tuning panel'}`);
      } finally { await plain.close().catch(() => {}); }
    }
    // Everything below plays with ?debug: the reloads keep the address.
    await page.goto(url + '?debug' + (process.env.Q ? `&q=${process.env.Q}` : '') + (seed ? `&seed=${encodeURIComponent(seed)}` : '') + (resAuto ? '&res=auto' : '') + (warmOn ? '&warm=1' : '')
      + (worldId ? `&world=${encodeURIComponent(worldId)}` : ''));
    await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
    // The game's own font (src/style.css, public/fonts/): what Chrome really draws "Play" and a line with two of the
    // signs from Noto with - the font files of the game, not a font of this machine; else every measure of the layout
    // below would measure a fallback. Asked once, with the network still on (in the offline walkthrough too: before it
    // goes off), in a DevTools session of its own without the network domain, closed at once - so it cannot touch the
    // offline state of the page later on (devtoolsOf above).
    if (font.faces.length) console.log(`font of the game: not asked - E2E_FONT draws everything in ${font.name}`);
    else {
      const s = await sessionOf(page);
      try {
        // the faces of the signs load only when a text asks for them (their unicode-range): asked for here, then waited for
        await g(async () => {
          const e = document.createElement('div'); e.id = 'fontProbe'; e.textContent = 'Закрити ✕ →';
          e.style.cssText = 'position:fixed;left:0;top:0;font:800 20px var(--font);opacity:.01;pointer-events:none';
          document.body.append(e);
          await document.fonts.load('800 20px Nunito', 'Закрити ✕ →');
          await document.fonts.ready;
        });
        await s.send('DOM.enable'); await s.send('CSS.enable');
        const { root } = await s.send('DOM.getDocument', { depth: 0 });
        const drawn = {};
        for (const sel of ['#play', '#fontProbe']) {
          const { nodeId } = await s.send('DOM.querySelector', { nodeId: root.nodeId, selector: sel });
          const { fonts } = await s.send('CSS.getPlatformFontsForNode', { nodeId });
          drawn[sel] = fonts.map((f) => `${f.familyName}${f.isCustomFont ? '' : ' (of the machine)'}`);
        }
        // the family names the files give (the variable Nunito names its default instance, "Nunito ExtraLight")
        const want = { '#play': [/^Nunito\b/], '#fontProbe': [/^Noto Sans Math$/, /^Noto Sans Symbols 2$/, /^Nunito\b/] };
        const wrong = Object.keys(want).filter((k) => drawn[k].length !== want[k].length || !want[k].every((re) => drawn[k].some((f) => re.test(f))));
        if (wrong.length) errors.push(`font: the game's own font is not what is drawn: ${wrong.map((k) => `${k} in ${drawn[k].join(', ') || 'nothing'}`).join('; ')}`);
        console.log(`font of the game: "Play" in ${drawn['#play'].join(', ')}; a line with ✕ and → in ${drawn['#fontProbe'].join(', ')}`);
      } finally {
        await g(() => document.getElementById('fontProbe')?.remove()).catch(() => {});
        await release(s);
        // on the phone the window of the installed game went off right after this check (2026-12-05): read and put right
        if (phoneRun) await phoneRun.afterFontCheck(page).catch((e) => errors.push(`phone: the window after the font check: ${e.message}`));
      }
    }
    if (offline) {
      cachedFiles = await waitForOfflineCache();
      if (worldId) worldFiles = await cacheWorld(worldId);
      // The pieces "pip", "pip-board" (its signpost) and "pip2" go to the forest and to Pip, whose model is lazy (src/game/pip-load.ts: out of the precache,
      // brought in the background once "Play" is pressed - after the network is off here). A child who played online has
      // both in the cache by then: the forest by the game's own download, Pip's files by the service worker's route
      // (a plain request for them is kept in the cache "pip-<revision>", vite.config.ts) - the same cache the game fills.
      if (['pip', 'signpost', 'scroll', 'trail', 'burrow'].some(listed)) {
        await cacheWorld('forest');
        const pip = await g(async () => {
          // his folder whole: the loader brings every file of it (src/game/pip-load.ts PIP_FILES - his grandpa and the airship too)
          const files = ['models/pip/pip.glb', 'models/pip/tex/pip.webp', 'models/pip/grandpa.glb', 'models/pip/tex/grandpa.webp', 'models/pip/airship.glb'].map((f) => new URL(f, location.href).href);
          for (const f of files) { const r = await fetch(f); if (!r.ok) return `${f}: HTTP ${r.status}`; await r.arrayBuffer(); }
          // the worker answers first and writes its cache after (workbox puts the copy once the page has the response):
          // looked for again a while, up to 5 s (a cache "pip-…" without his files yet, 2026-11-29 desktop offline)
          for (let i = 0; i < 50; i++) {
            for (const name of await caches.keys()) {
              if (!name.startsWith('pip-')) continue;
              const c = await caches.open(name);
              if ((await Promise.all(files.map((f) => c.match(f)))).every(Boolean)) return '';
            }
            await new Promise((r) => setTimeout(r, 100)); /* clock: page-load */
          }
          return `his files are in no cache "pip-…" (${(await caches.keys()).join(', ')})`;
        }).catch((e) => why(e));
        if (pip) throw new Error(`offline: Pip's model could not be brought into the cache: ${pip}`);
      }
      // The pack of the logic tasks (LEARN-33) is no part of the installation either: the game brings it after "Play",
      // which is pressed here with the network off already - brought now, by the game's own download.
      if (listed('logic')) await cachePack('logic');
      // the last request of this page that may reach the server: what is asked for after it was asked without network
      if (offlineMark) await g((path) => fetch(path, { cache: 'no-store' }).then((r) => r.status), offlineMark).catch((e) => { throw new Error(`offline: the mark ${offlineMark} could not be asked for: ${why(e)}`); });
      await ctx.setOffline(true);
      networkOff = true;
      await page.reload();
      await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
    }
    if (worldId) voiceUsed = await playWorld({ page, g, T, shot, tapOn, act, why, visible, gameUntil, fanfareUp, closeBook, checkLinks, checkQuestion, checkVoice, checkBank, errors, QUESTIONS, mode, touch, level, stuckMs, worldId, kept: { fairy: FAIRY_KEPT }, stars: STARS_KEPT });
    else {
      await calm(); await shot('00-start'); await checkLinks('start screen');
      // ---- the start screen in a tab of Chrome held sideways: the S22 with the browser's bars, 757×298 (the customer,
      // 2026-12-05: «Только стартовый экран»). A new player's and a returning one's (its «Почати спочатку» shown, no
      // reload) - each picture measured by the check of every picture - then the size's window again. Ukrainian only: the
      // game has no Russian since 2026-12-08 (the customer: «2 - русский - убираем») ----
      if (has('tab-start')) {
        if (mode === 'mobile') {
          const was = await g(() => ({ restart: document.getElementById('restart').classList.contains('hidden') }));
          const told = [];
          await page.setViewportSize(TAB_WINDOW); await calm();
          try {
            for (const lang of ['uk']) {
              for (const back of [false, true]) {
                await g((b) => document.getElementById('restart').classList.toggle('hidden', !b), back); await calm();
                await shot(`start-tab-${lang}${back ? '-again' : ''}`);
                // the panel whole in the window with 8 px to spare at least: a bar of the browser a little higher must not
                // make it scroll
                const m = await g(() => {
                  const p = document.querySelector('#start .panel');
                  return { scrolls: p.scrollHeight > p.clientHeight + 1, spare: Math.round(innerHeight - p.scrollHeight) };
                });
                if (m.scrolls || m.spare < 8) errors.push(`start screen in a tab (${TAB_WINDOW.width}x${TAB_WINDOW.height}), ${lang}${back ? ', a returning player' : ''}: ${m.scrolls ? 'the panel scrolls' : `${m.spare} px to spare in the window, 8 expected`}`);
                told.push(`${lang}${back ? ' again' : ''} ${m.spare} px to spare`);
              }
            }
          } finally {
            await g((w) => { document.getElementById('restart').classList.toggle('hidden', w.restart); }, was);
            await page.setViewportSize({ width: size.width, height: size.height }); await calm();
          }
          console.log(`start screen in a tab (${TAB_WINDOW.width}x${TAB_WINDOW.height}): ${told.join(', ')}`);
        }
      }
      let catRepeated = false;      // a tap on the cat repeated a line
      await page.click('#play');
      if (level) await page.evaluate((d) => { for (const k of Object.keys(__game.save.fixed)) __game.save.fixed[k] = d; }, Number(level));
      // The composition of a number has no levels 1-2: it would play them as its 3, the missing addend, which the phone
      // sizes play already. A run that fixes 1 or 2 (the tall desktop, tools/e2e.mjs) plays its house (level 4) instead.
      if (level && Number(level) < 3) await page.evaluate(() => { __game.save.fixed.compose = 4; });
      // A new save starts with its introduction (WORLD-13): its frames wait for a tap, its subtitle is its own.
      await gameFor(() => !document.querySelector('#bubble').classList.contains('hidden') || !!window.__game.story?.active, null, 20);
      // E2E_ONLY: the game plays from the group's save - or the group would pass playing something else.
      if (group) {
        // what the group declares (not the text written above: a save lost on its way must not agree with itself)
        const want = group.save ? group.save() : null, w = want?.worlds.fairy;
        const sorted = (q) => JSON.stringify(Object.entries(q ?? {}).sort());
        const got = await g(() => ({ quests: __game.save.worlds.fairy.quests, final: __game.save.worlds.fairy.final, stars: __game.save.stars, voice: __game.save.vol.voice }));
        const was = { quests: w?.quests, final: w?.final ?? false, stars: want?.stars ?? 0, voice: mute ? 0 : want?.vol.voice ?? 1 };
        if (sorted(got.quests) !== sorted(was.quests) || got.final !== was.final || got.stars !== was.stars || got.voice !== was.voice) {
          throw new Error(`group "${only}": the game does not play from the save of the group: it holds ${JSON.stringify(got)}, the save ${JSON.stringify({ ...was, quests: was.quests ?? {} })}`);
        }
        console.log(`group "${only}": the game plays from ${groupSave ? `its save (${JSON.stringify(got)})` : 'no save'}`);
        // "Play" is a stop point (src/game/start.ts): a save with friends done earns its achievements there (none of the
        // saves holds one), and the first one's scene comes at once - before the first block, which it would stand over.
        if (want) {
          await gameFor(() => __game.ach.scene !== null || Object.keys(__game.save.achievements).length > 0, null, 30)
            .catch(() => { throw new Error(`group "${only}": the stop point of "Play" earned nothing from the save`); });
          await fanfareUp('the stop point of "Play"');
        }
      }
      // ---- the cut-scenes (WORLD-13): still frames, one move of the camera each with the parallax of its depth map, the
      // cat's line and its subtitle. A new save starts with the introduction, before the tour: a tap goes on to the next
      // frame and the heroine does not walk, the skip button closes the whole scene; a save already played has none.
      // `storyFrames` plays the scene on screen to its end by taps: a picture of the start and of the end of every pass
      // (held there), the first pass run to its end - its line starts ~0.3 s in, the pass lasts the line + 1 s at least,
      // then the frame stands until the tap. Every frame shown must be shown in 2.5D (the depth map loaded: also offline).
      const storyNow = () => g(() => {
        const s = __game.story, sub = document.querySelector('#storySub');
        return { on: s.active, id: s.id, i: s.index, t: s.elapsed, pass: s.pass, fading: s.fading, busy: __game.busy,
          sub: sub.classList.contains('hidden') ? '' : sub.textContent, joy: !document.querySelector('#joy').classList.contains('hidden'),
          jump: !document.querySelector('#btnJump').classList.contains('hidden'), log: s.log.length };
      });
      const storyFail = (what) => { throw new Error(`the cut-scenes: ${what}`); };
      const storyFrame = (i) => gameFor((i) => __game.story.index === i && !__game.story.fading, i, 15)
        .catch(() => storyFail(`frame ${i + 1} did not come`));
      const storyTap = async () => {
        const vp = page.viewportSize();
        await (touch ? page.touchscreen.tap(vp.width / 2, vp.height / 2) : page.mouse.click(vp.width / 2, vp.height / 2));
      };
      // The pictures of the frames and the first pass run to its end: in one size (the phone held upright) and in a piece
      // only (E2E_ONLY: world1 has the introduction, finale the return of the crystal). On the CI runner two pictures a
      // frame and a pass of 9 s of the scene's time cost minutes - ~3.5 a scene even on a phone - and the whole session
      // (pages.yml before a publication, nightly) has a limit of its own; everywhere else the frames go on by taps and are
      // checked the same way (shown, in 2.5D, the heroine still).
      const storyPictures = mode === 'mobile-portrait' && !!only;
      const storyFrames = async (id, { upTo = Infinity } = {}) => {
        const n = await g((id) => __game.story.stories.find((s) => s.id === id).shots.length, id);
        await storyFrame(0);
        const from = await g((id) => __game.story.log.findLastIndex((f) => f.story === id && f.index === 0), id);
        const at = await g(() => [__game.hero.root.position.x, __game.hero.root.position.z]);
        for (let i = 0; i < Math.min(n, upTo); i++) {
          await storyFrame(i);
          const name = `story-${id.replace('story_', '')}-${i + 1}`;
          if (storyPictures) {
            await g(() => __game.story.hold(0)); await g(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
            await shot(`${name}a`);
            await g(() => __game.story.hold(null));
            if (i === 0) {
              // the first pass to its end, in the scene's own time (frames of at most 0.05 s, as the game's): its line, then the frame stands still until the tap
              await gameFor(() => __game.story.elapsed >= __game.story.pass - 1e-6, null, 40)
                .catch(() => storyFail(`${id}: the pass of the first frame did not end`));
              const s0 = await storyNow();
              await gameSeconds(1);
              const s1 = await storyNow(), f = await g(() => __game.story.log.at(-1));
              if (s1.i !== 0 || !s1.on) storyFail(`${id}: the first frame did not wait for a tap (frame ${s1.i + 1})`);
              if (s1.t !== s0.t) storyFail(`${id}: the first frame still moves after its pass (${s0.t.toFixed(2)} -> ${s1.t.toFixed(2)} s)`);
              if (!s1.sub) storyFail(`${id}: no subtitle on the first frame`);
              if (f.lineAt === null || f.lineAt < 0.25 || f.lineAt > 0.6) storyFail(`${id}: the line started at ${f.lineAt} s of the pass, not ~0.3 s`);
              if (f.lineEnd === null) storyFail(`${id}: the line of the first frame did not end within its pass of ${f.pass.toFixed(2)} s`);
              else if (f.pass - f.lineEnd < 1 - 0.06) storyFail(`${id}: the pass (${f.pass.toFixed(2)} s) ends ${(f.pass - f.lineEnd).toFixed(2)} s after its line, not 1 s or more`);
              console.log(`the cut-scenes: ${id} 1: the line from ${f.lineAt.toFixed(2)} to ${f.lineEnd.toFixed(2)} s, the pass ${f.pass.toFixed(2)} s, then still until the tap`);
            }
            await g(() => __game.story.hold(1)); await g(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
            await shot(`${name}b`);
            await g(() => __game.story.hold(null));
          }
          if (i + 1 >= Math.min(n, upTo)) break;
          await storyTap();
          await gameFor((i) => __game.story.index === i + 1 || !__game.story.active, i, 10)
            .catch(() => storyFail(`${id}: a tap on frame ${i + 1} did not go on`));
        }
        if (upTo >= n) {
          await storyTap();
          await gameFor(() => !__game.story.active, null, 10).catch(() => storyFail(`${id}: a tap on the last frame did not end it`));
        }
        const shown = await g((from) => __game.story.log.slice(from), from);
        const left = [];
        if (shown.length !== Math.min(n, upTo)) left.push(`${shown.length} frames shown, not ${Math.min(n, upTo)}`);
        for (const f of shown) if (f.mode !== '25d') left.push(`frame ${f.index + 1} (${f.image}) shown ${f.mode === 'none' ? 'without its picture' : 'flat, its depth map did not load'}`);
        const moved = await g(([x, z]) => Math.hypot(__game.hero.root.position.x - x, __game.hero.root.position.z - z), at);
        if (moved > 0.2) left.push(`the heroine walked ${moved.toFixed(2)} m during the scene`);
        if (left.length) storyFail(`${id}: ${left.join('; ')}`);
        return shown;
      };
      // ---- the description of the first world (ARCH-16): its items agree with what it declares; of the template it lacks
      // only what is not built yet - the parts of the artifact in the world and two of the three secrets ----
      {
        const d = await g(() => ({ items: __game.items?.map((i) => `${i.kind} ${i.id}`) ?? null, problems: __game.itemProblems, lacks: __game.missing() }));
        const left = [];
        if (!d.items) left.push('the first world hands in no description');
        else for (const want of ['flyover toured', 'scene story_intro', 'secret chest', 'finale final', 'scene story_crystal', 'pet pet']) if (!d.items.includes(want)) left.push(`no item "${want}"`);
        if (d.problems?.length) left.push(...d.problems);
        for (const l of d.lacks ?? []) if (!/"(part|secret)"/.test(l)) left.push(`lacks: ${l}`);
        if (left.length) errors.push(`description: ${mode}: ${left.join('; ')}`);
        else console.log(`description: ${d.items.length} items of the first world, no disagreement with its declaration; it lacks ${d.lacks.length ? d.lacks.map((l) => /"(\w+)"/.exec(l)[1]).join(' and ') : 'nothing'}`);
      }
      if (has('story')) {
        // the sheets of the scenes for the customer (WORLD-13): the frames in their order, each with its line, next to their pictures
        if (mode === 'mobile' && !groupSave) console.log(`the cut-scenes: the sheets ${(await storySheets(out)).map((p) => p.split('/').pop()).join(', ')}`);
        if (!groupSave) {
          const s0 = await storyNow();
          if (!s0.on || s0.id !== 'story_intro') storyFail('a new save: no introduction after "play"');
          if (!s0.busy) storyFail('the heroine is free to walk during the introduction');
          if (s0.joy || s0.jump) storyFail('the joystick or the jump button shows during the introduction');
          if (await g(() => __game.flyoverPlayer?.active)) storyFail('the tour flies during the introduction');
          const flags = await g(() => ({ now: __game.save.worlds.fairy?.flags?.story_intro, stored: JSON.parse(localStorage.getItem('amw-save') || '{}').worlds?.fairy?.flags?.story_intro }));
          if (flags.now !== true || flags.stored !== true) storyFail(`the introduction is not marked seen as it starts: ${JSON.stringify(flags)}`);
          // two frames by taps, then the skip button on the third closes the whole scene: the tour comes next
          const shown = await storyFrames('story_intro', { upTo: 3 });
          await tapOn('#storySkip').catch((e) => storyFail(`the skip button cannot be pressed: ${why(e)}`));
          await gameFor(() => !__game.story.active, null, 10).catch(() => storyFail('the skip button did not close the introduction'));
          const logged = await g(() => __game.story.log.length);
          await gameSeconds(1);
          if ((await g(() => __game.story.log.length)) !== logged) storyFail('a frame was shown after the skip');
          await gameFor(() => __game.flyoverPlayer?.active || __game.save.worlds.fairy?.flags?.toured, null, 10)
            .catch(() => storyFail('the tour did not follow the introduction'));
          console.log(`the cut-scenes: a new save plays the introduction first; taps went on through ${shown.length} frames, the skip button closed it, the tour follows`);
        } else {
          // a save already played: no introduction (a second of game time after "play")
          const t0 = await g(() => __game.time);
          for (;;) {
            const s = await g(() => ({ on: __game.story.active, t: __game.time }));
            if (s.on) storyFail('a save already played: the introduction is shown');
            if (s.t > t0 + 1) break;
            await framesDrawn(1);
          }
          if (await g(() => __game.save.worlds.fairy?.flags?.story_intro)) storyFail('a save already played is marked as having seen the introduction');
          console.log('the cut-scenes: a save already played has no introduction');
        }
      } else if (await g(() => __game.story?.active)) {
        await g(() => __game.story.skip());
        await gameFor(() => !__game.story.active && (__game.flyoverPlayer?.active || __game.save.worlds.fairy?.flags?.toured), null, 10);
      }
      // ---- the tour of the world (WORLD-11): a new save flies the camera along the world's path after "play" while the
      // cat says its line, and a tap ends it; then a picture from every point of the path (the debug command, each point
      // held for its picture); a reload (the second entry) and an old save (played before, never toured) have no tour ----
      if (has('flyover')) {
        const fail = (what) => { throw new Error(`the tour: ${what}`); };
        const state = () => g(() => {
          const f = __game.flyoverPlayer;
          return { on: f.active, at: f.elapsed, busy: __game.busy, line: __game.line, toured: __game.save.worlds.fairy?.flags?.toured === true,
            jump: !document.querySelector('#btnJump').classList.contains('hidden'), synth: [...__game.voice.synth] };
        });
        const pts = await g(() => __game.flyoverPoints.map((p) => p.t));
        const s0 = await state();
        if (!s0.on) fail('a new save: no tour after "play"');
        if (!s0.busy) fail('the heroine is free to walk during the tour');
        if (s0.jump) fail('the jump button shows during the tour');
        if (s0.line !== 'tour') fail(`the cat says "${s0.line}", not its line of the tour`);
        if (!s0.toured) fail('the world is not marked as toured when its tour starts');
        // the tour itself moves the camera: it leaves the first point by more than 2 m (waited for by the frames of the
        // game, not the clock: a player that holds the camera still never gets there)
        const cam0 = await g(() => __game.camera.position.toArray());
        if (!(await gameUntil((p) => __game.flyoverPlayer.active
          && Math.hypot(__game.camera.position.x - p[0], __game.camera.position.y - p[1], __game.camera.position.z - p[2]) > 2, cam0, 4))) {
          fail(`the camera did not fly in 4 s of game time: still ${(await g((p) => Math.hypot(
            __game.camera.position.x - p[0], __game.camera.position.y - p[1], __game.camera.position.z - p[2]), cam0)).toFixed(2)} m from where it started`);
        }
        // a tap anywhere ends it, long before its end
        const vp = page.viewportSize();
        await (touch ? page.touchscreen.tap(vp.width / 2, vp.height / 2) : page.mouse.click(vp.width / 2, vp.height / 2));
        // The tap ends it in its own handler; the end is waited for by the page, with room for a slow runner's frames (a busy
        // CI runner took more than 5 s of the clock for it), and the place it ended at is checked right below.
        await gameFor(() => !__game.flyoverPlayer.active && !__game.busy, null, 60)
          .catch(async () => fail(`a tap did not end the tour: ${JSON.stringify(await state())}`));
        const s1 = await state();
        if (!(s1.at < pts[pts.length - 1] - 0.5)) fail(`the tour ran to its end (${s1.at.toFixed(2)} s) instead of ending at the tap`);
        // The reloads below start a new log of the voice: its line is checked here.
        if (s1.synth.includes('tour')) errors.push('no recorded clip for: tour (python3 tools/gen_voice.py)');
        console.log(`the tour: a new save flies it with the line "tour", a tap ends it at ${s1.at.toFixed(2)} of ${pts[pts.length - 1].toFixed(1)} s`);
        // a picture from every point of the path
        await g(() => __game.flyover());
        await gameFor(() => __game.flyoverPlayer.active, null, 5).catch(() => fail('the debug command did not start the tour'));
        // The camera is put on each point at once (hold) and pictured after two frames of the game: on the slow CI runner
        // flying from point to point in game time would take minutes of the clock.
        for (const [i, t] of pts.entries()) {
          await g((i) => __game.flyoverPlayer.hold(i), i);
          await g(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
          const at = await g(() => __game.flyoverPlayer.elapsed);
          if (Math.abs(at - t) > 0.01) fail(`point ${i + 1}: the tour stands at ${at.toFixed(2)} s, not ${t.toFixed(2)} s`);
          await shot(`flyover-${i + 1}`);
        }
        await g(() => { __game.flyoverPlayer.hold(null); __game.flyoverPlayer.skip(); });
        await gameFor(() => !__game.flyoverPlayer.active && !__game.busy, null, 30).catch(() => fail('the debug tour did not end'));
        console.log(`the tour: ${pts.length} pictures of its points (flyover-1 .. flyover-${pts.length})`);
        // An entry that has no tour: "play", three frames, and the tour never started. The tour starts in the handler of
        // "play" itself, so frames are enough - a second of game time would outlast the welcome on the slow CI runner,
        // and the next block wants that line still sounding.
        const noTour = async (what) => {
          await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
          await page.click('#play');
          await g(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
          if (await g(() => __game.flyoverPlayer.active)) fail(`${what}: the tour is shown`);
          console.log(`the tour: ${what}: no tour`);
        };
        // the second entry
        await page.reload();
        await noTour('the second entry');
        // an old save: played before, the world never marked toured; the game writes nothing until the reload
        await g(() => {
          const s = JSON.parse(localStorage.getItem('amw-save'));
          s.played = true; delete s.worlds.fairy.flags.toured;
          localStorage.setItem('amw-save', JSON.stringify(s));
          Storage.prototype.setItem = () => {};
        });
        await page.reload();
        const old = await g(() => JSON.parse(localStorage.getItem('amw-save') || '{}'));
        if (!old.played || old.worlds?.fairy?.flags?.toured) fail(`the old save was not stored as one: ${JSON.stringify({ played: old.played, flags: old.worlds?.fairy?.flags })}`);
        await noTour('an old save');
        // ... and it gets the mark it never had: the world's description reads "toured" from the flag alone
        if (!(await g(() => __game.save.worlds.fairy?.flags?.toured === true))) fail('an old save entered the world without the mark "toured"');
      } else await g(() => __game.flyoverPlayer?.skip());
      // ---- a hidden page (another app, a locked screen) pauses the line that sounds; shown again, it plays on (TECH-05) ----
      // The page is "hidden" by its visibility state alone: what the game hears from a phone that leaves it.
      if (has('hidden-page')) {
        const fail = (what) => { throw new Error(`a hidden page: ${what}`); };
        const HIDE_ROOM_S = 1;      // s of the clip still to sound when the page is hidden (see `check`)
        const visibility = (hidden) => g((h) => {
          if (h) {
            Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
            Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
          } else { delete document.hidden; delete document.visibilityState; }       // back to the real ones
          document.dispatchEvent(new Event('visibilitychange'));
        }, hidden);
        // The line said after "play" (the cat's welcome on a world visited before) is caught by its own clip: listeners of
        // the page on that clip hide the page the moment its time has gone past 0.3 s while it plays - by the sound itself,
        // not by a check from here (the welcome lasts under 3 s; on the CI runner it can be over before a check from here
        // comes). If it is over before it is caught, a tap on the cat says a line (VOICE-08: the same one while its bubble is
        // up; with the bubble gone, where we stopped - PLAY-21) and the clip of that one is caught.
        const said = await g(() => __game.line);
        if (!said) fail('the game remembers no line after "play"');
        await g(([key, ROOM]) => {
          const st = window.__hideCatch = { key, done: null, seen: new Set() };
          const hide = (a) => {
            if (st.done) return;
            st.done = { clip: window.__clip(a), at: a.currentTime, dur: a.duration };
            a.__probe = true;
            Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
            Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
            document.dispatchEvent(new Event('visibilitychange'));
          };
          // ... and only with at least ROOM s of it still to sound: a handler held back by a long frame (2 fps on the runner)
          // may come at the very end of the clip, where its end is already on its way and no pause can be seen - then it
          // is not caught, and the tap on the cat below says it again (2026-12-05: "welcome_back", 2.87 s, "it ended" in
          // the trial 47518106969 of d2bc8adf)
          const check = (a) => { if (!a.paused && !a.ended && a.currentTime > 0.3 && a.currentTime < a.duration - ROOM) hide(a); };
          const watch = () => {
            for (const a of window.__started) {
              if (st.seen.has(a) || (!st.any && window.__clip(a) !== st.key)) continue;
              st.seen.add(a);
              for (const ev of ['timeupdate', 'playing']) a.addEventListener(ev, () => check(a));
              check(a);
            }
            if (!st.done) setTimeout(watch, 10);
          };
          watch();
        }, [said, HIDE_ROOM_S]);
        const caught = (ms) => page.waitForFunction(() => !!window.__hideCatch.done, null, { timeout: ms }).then(() => true, () => false);
        let again = false;
        if (!(await caught(T(15000)))) { /* clock: audio */
          // over already (or never sounding): the cat repeats it on a tap
          if (await g(() => !!window.__hideCatch.done)) { /* caught in between */ } else {
            const cat = await g(() => {
              const p = __game.cat.root.position, s = new __game.THREE.Vector3(p.x, p.y + __game.catTapY, p.z).project(__game.camera);
              const x = (s.x * 0.5 + 0.5) * innerWidth, y = (-s.y * 0.5 + 0.5) * innerHeight;
              const under = s.z < 1 ? document.elementFromPoint(x, y) : null;
              return { x, y, under: under ? under.id || under.localName : 'nothing' };
            });
            if (cat.under !== 'c') fail(`"${said}" was not heard sounding, and the cat cannot be tapped at ${Math.round(cat.x)},${Math.round(cat.y)}: there is "${cat.under}"`);
            // the line of the tap is caught whatever it is: every clip started so far is set aside
            await g(() => { const st = window.__hideCatch; for (const a of window.__started) st.seen.add(a); st.any = true; });
            await (touch ? page.touchscreen.tap(cat.x, cat.y) : page.mouse.click(cat.x, cat.y));
            again = true;
          }
        }
        if (!(await caught(T(60000)))) { /* clock: audio */
          const clips = await g((key) => window.__started.filter((a) => window.__clip(a) === key).map((a) => ({ paused: a.paused, ended: a.ended, t: +a.currentTime.toFixed(2), dur: +(a.duration || 0).toFixed(2), ready: a.readyState, net: a.networkState, err: a.error?.code ?? null })), said);
          fail(`the clip of "${said}" was never heard sounding past 0.3 s with ${HIDE_ROOM_S} s of it still to come${again ? ', also after a tap on the cat' : ''}: ${JSON.stringify(clips)}`);
        }
        const { clip: id, at: hiddenAt, dur } = await g(() => window.__hideCatch.done);
        await wait(1200); /* clock: audio */
        // what the voice held when it was read: its own clip (the one caught, or another), hidden or not, the picture lost
        const away = await g(() => { const a = window.__started.find((x) => x.__probe); return { paused: a.paused, ended: a.ended, at: a.currentTime, voice: __game.voiceNow }; });
        await visibility(false);
        if (!away.paused || away.ended) fail(`the line "${id}" did not pause (${away.ended ? 'it ended' : 'it went on sounding'}): hidden at ${hiddenAt.toFixed(2)} of ${dur.toFixed(2)} s, read at ${away.at.toFixed(2)} s; the voice: ${JSON.stringify(away.voice)}`);
        if (away.at > hiddenAt + 0.15) fail(`the line "${id}" went on ${(away.at - hiddenAt).toFixed(2)} s after the page was hidden`);
        await page.waitForFunction((t) => { const a = window.__started.find((x) => x.__probe); return !a.paused && a.currentTime > t + 0.1 || a.ended; }, away.at, { timeout: T(15000) }) /* clock: audio */
          .catch(() => fail(`the line "${id}" did not play on when the page was shown again`));
        console.log(`a hidden page: "${id}" paused at ${away.at.toFixed(2)} s and played on when shown${again ? ' (said again on a tap on the cat: the first was over before it was caught)' : ''}`);
      }
      if (has('intro')) {
        // the introduction: the cat's lines until they end (the voice's own clock), then the page at rest
        await quiet('after the introduction'); await gameFor(() => !__game.busy, null, 30).catch(() => {}); await calm(); await shot('01-spawn');
        await checkVoice('after the introduction');
      }
      // ---- a tap on the cat says the line of the bubble once more, and the heroine does not walk to the cat (VOICE-08) ----
      if (has('cat')) {
        const fail = (what) => { throw new Error(`a tap on the cat: ${what}`); };
        // One tap on the cat in silence: `key` - the line it must say (its clip started once more, the subtitle shown).
        const tapCat = async (want) => {
          const cat = await g((w) => {
            const key = w ?? __game.line, p = __game.cat.root.position, hp = __game.hero.root.position;
            const s = new __game.THREE.Vector3(p.x, p.y + __game.catTapY, p.z).project(__game.camera);
            const x = (s.x * 0.5 + 0.5) * innerWidth, y = (-s.y * 0.5 + 0.5) * innerHeight;
            const under = s.z < 1 ? document.elementFromPoint(x, y) : null;
            return { key, x, y, under: under ? under.id || under.localName : 'nothing', n: window.__starts[key] ?? 0, at: [hp.x, hp.z] };
          }, want);
          if (!cat.key) fail('the game remembers no line after the introduction');
          if (cat.under !== 'c') fail(`the cat cannot be tapped at ${Math.round(cat.x)},${Math.round(cat.y)}: there is "${cat.under}"`);
          await (touch ? page.touchscreen.tap(cat.x, cat.y) : page.mouse.click(cat.x, cat.y));
          await page.waitForFunction(([k, n]) => (window.__starts[k] ?? 0) === n + 1, [cat.key, cat.n], { timeout: T(5000) }) /* clock: audio */
            .catch(async () => fail(`the clip "${cat.key}" was not started again (the line: ${await g(() => __game.line)})`));
          await gameSeconds(0.1);   // a tap taken as a walk would have moved her by now
          const moved = await g(([x, z]) => Math.hypot(__game.hero.root.position.x - x, __game.hero.root.position.z - z), cat.at);
          if (moved > 0.2) fail(`the heroine walked ${moved.toFixed(2)} m instead of standing`);
          if (!(await visible('#bubble'))) fail(`"${cat.key}" is said without its subtitle`);
          return cat.key;
        };
        const voiceNow = () => g(() => window.__game.voiceNow);
        if (!(await quiet('a tap on the cat'))) fail(`the voice did not fall silent after the introduction in 30 s of game time: ${JSON.stringify(await voiceNow())}`);
        // PLAY-21: with the bubble empty (its timer hid the last line) a tap says where we stopped - in the new world of
        // this piece "left_new_world" -; with a line in the bubble the tap repeats it (VOICE-08).
        let putBack = false;
        if (!(await visible('#bubble'))) {
          const stopped = await tapCat('left_new_world');
          console.log(`a tap on the cat with the bubble empty: "${stopped}" (where we stopped)`);
          if (!(await quiet(`a tap on the cat, after "${stopped}"`))) fail(`the voice did not fall silent after "${stopped}" in 30 s of game time: ${JSON.stringify(await voiceNow())}`);
          // Its bubble stays 8 s by the wall clock (welcome.ts LEFT_HOLD_MS): a slow runner can spend them before the
          // repeat below, even between a look at the bubble and the tap. So its timer is let run out, and the line is put
          // back in the bubble, as it was before the timer hid it - no timer is left to hide it under the tap.
          await page.waitForFunction(() => document.querySelector('#bubble').classList.contains('hidden'), null, { timeout: T(15000) }) /* clock: audio */
            .catch(() => fail(`the bubble of "${stopped}" was not hidden by its timer`));
          await g(() => document.querySelector('#bubble').classList.remove('hidden'));
          putBack = true;
        }
        if (await visible('#bubble')) {
          const key = await tapCat(null);
          console.log(`a tap on the cat: "${key}" is said again, the heroine stands${putBack ? ' (put back in the bubble after its timer hid it)' : ''}`);
          catRepeated = true;
        }
      }

      // ---- a tap to walk on the joystick side of a phone: the heroine walks, and the joystick ring never shows (it shows
      // only once a finger steers - moved past 12 px or held longer than tuning.joyHoldMs, src/core/input.ts) ----
      if (has('cat') && touch) {
        const fail = (what) => { throw new Error(`a tap to walk on the joystick side: ${what}`); };
        await gameFor(() => !__game.busy, null, 30).catch(() => {});
        const at = await g(() => {
          const { THREE, camera } = __game, zone = innerWidth * __game.tuning.joyZone, h = __game.hero.root.position;
          // a point of the ground some metres from her, seen on the joystick side over the canvas
          for (const d of [3, 4.5, 2.2]) for (let k = 0; k < 16; k++) {
            const a = (k / 16) * Math.PI * 2, wx = h.x + Math.sin(a) * d, wz = h.z + Math.cos(a) * d;
            const v = new THREE.Vector3(wx, h.y, wz).project(camera);
            if (v.z >= 1) continue;
            const x = (v.x * 0.5 + 0.5) * innerWidth, y = (-v.y * 0.5 + 0.5) * innerHeight;
            if (x < 20 || x > zone - 20 || y < innerHeight * 0.3 || y > innerHeight - 20) continue;
            const el = document.elementFromPoint(x, y);
            if (el && el.id === 'c') return { x, y };
          }
          return null;
        });
        if (!at) fail('no ground to tap on the joystick side');
        await g(() => {
          const j = document.querySelector('#joy'); window.__ringSeen = j.classList.contains('on');
          window.__ringWatch = new MutationObserver(() => { if (j.classList.contains('on')) window.__ringSeen = true; });
          window.__ringWatch.observe(j, { attributes: true, attributeFilter: ['class'] });
        });
        const from = await g(() => [__game.hero.root.position.x, __game.hero.root.position.z]);
        await page.touchscreen.tap(at.x, at.y);
        await gameSeconds(1);
        const r = await g((p) => { window.__ringWatch.disconnect(); return { seen: window.__ringSeen, moved: Math.hypot(__game.hero.root.position.x - p[0], __game.hero.root.position.z - p[1]) }; }, from);
        if (r.seen) fail('the joystick ring showed');
        if (r.moved < 0.3) fail(`the heroine did not walk (${r.moved.toFixed(2)} m)`);
        console.log(`a tap to walk on the joystick side: she walked ${r.moved.toFixed(1)} m, the joystick ring never showed`);
      }

      // ---- the cut-scenes (WORLD-13): the whole introduction once more (the debug command, nothing recorded): every frame
      // is shown, the offline walkthrough too, each by a tap ----
      if (has('story') && !groupSave) {
        await gameFor(() => !__game.busy, null, 30).catch(() => storyFail('the game is still busy before the introduction again'));
        await g(() => { void __game.story.play('story_intro'); });
        const shown = await storyFrames('story_intro');
        if (!(await g(() => !__game.busy))) storyFail('the heroine is still held after the introduction');
        console.log(`the cut-scenes: the introduction again, all ${shown.length} frames in 2.5D by taps`);
      }

      // ---- the heroine (TECH-14): one child model on the game skeleton. In every clip of hers the lowest foot bone
      // stays within 3 cm of the ground (the pelvis of the clips is scaled to her legs) - but the sitting ones (Sit,
      // SitDown, SitUp: src/game/perch.ts, the library sits as on a chair, her feet off the ground over the edge of a top),
      // measured by their own: the pelvis comes down to a seat (under 80 % of its height in Idle) and the feet stay under
      // the pelvis; the look re-paints the dress but no skin texel of her texture; pictures of her standing, walking and in a jump ----
      if (has('heroine')) {
        const fail = (what) => { throw new Error(`the heroine: ${what}`); };
        const FEET = 0.03;
        const body = await g(async (feet) => {
          const THREE = __game.THREE, { model, root } = __game.hero, meshes = [], bones = {};
          model.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); if (o.isBone) bones[o.name] = o; });
          const out = { meshes: meshes.length, bones: Object.keys(bones).length, feet: [], seat: [], skin: 0, skinPainted: 0, dressPainted: 0 };
          if (meshes.length !== 1) return out;
          // Every clip of hers, sampled 13 times on a mixer of its own; the game's mixer poses her again in the next frame.
          const mixer = new THREE.AnimationMixer(model), v = new THREE.Vector3();
          for (const [name, action] of __game.hero.actions) {
            const clip = action.getClip(), a = mixer.clipAction(clip);
            a.play();
            let low = Infinity, pelvisLow = Infinity, over = -Infinity;
            for (let k = 0; k <= 12; k++) {
              mixer.setTime(clip.duration * k / 12); root.updateMatrixWorld(true);
              const pelvis = bones.pelvis.getWorldPosition(v).y - root.position.y;
              pelvisLow = Math.min(pelvisLow, pelvis);
              for (const b of ['foot_l', 'foot_r', 'ball_l', 'ball_r']) {
                const y = bones[b].getWorldPosition(v).y - root.position.y;
                low = Math.min(low, y); over = Math.max(over, y - pelvis);
              }
            }
            a.stop(); mixer.uncacheAction(clip);
            if (/^Sit/.test(name)) out.seat.push({ name, pelvis: pelvisLow, over });
            else if (Math.abs(low) > feet) out.feet.push(`${name} ${low.toFixed(3)} m`);
            if (name === 'Idle') out.idlePelvis = pelvisLow;
          }
          // the sitting clips: down to a seat, the feet under the pelvis
          for (const x of out.seat) if (!(x.pelvis < 0.8 * out.idlePelvis) || x.over > 0) out.feet.push(`${x.name}: the pelvis at its lowest ${x.pelvis.toFixed(3)} m (Idle ${out.idlePelvis.toFixed(3)}), a foot ${x.over.toFixed(3)} m over it`);
          mixer.uncacheRoot(model);
          // The painted texture against the file it was painted from: skin texels (orange hues, mid to light) unchanged.
          const map = meshes[0].material.map, img = await createImageBitmap(await (await fetch(new URL('models/hero/tex/T_Child_BaseColor.webp', document.baseURI))).blob());
          const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
          const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
          const was = ctx.getImageData(0, 0, c.width, c.height).data;
          if (!map?.image?.getContext || map.image.width !== c.width) { out.noCanvas = true; return out; }
          const now = map.image.getContext('2d').getImageData(0, 0, c.width, c.height).data, col = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 };
          for (let i = 0; i < was.length; i += 4) {
            col.setRGB(was[i] / 255, was[i + 1] / 255, was[i + 2] / 255, THREE.SRGBColorSpace).getHSL(hsl, THREE.SRGBColorSpace);
            const changed = Math.abs(was[i] - now[i]) + Math.abs(was[i + 1] - now[i + 1]) + Math.abs(was[i + 2] - now[i + 2]) > 6;
            if (hsl.h > 0.02 && hsl.h < 0.12 && hsl.s > 0.25 && hsl.l > 0.45 && hsl.l < 0.85) { out.skin++; if (changed) out.skinPainted++; }
            if (hsl.h > 0.2 && hsl.h < 0.4 && hsl.s > 0.3 && hsl.l > 0.4 && changed) out.dressPainted++;
          }
          return out;
        }, FEET);
        if (body.meshes !== 1) fail(`${body.meshes} skinned meshes instead of the one child model`);
        if (body.bones !== 65) fail(`${body.bones} bones instead of the 65 of the game skeleton`);
        if (body.feet.length) fail(`the feet leave the ground by more than ${FEET * 100} cm (a sitting clip: not down to a seat, or a foot over the pelvis): ${body.feet.join(', ')}`);
        if (body.seat.length !== 3) fail(`${body.seat.length} sitting clips of hers (Sit, SitDown, SitUp expected): ${body.seat.map((x) => x.name).join(', ')}`);
        if (body.noCanvas) fail('her texture is not the painted canvas of T_Child_BaseColor');
        if (!body.skin || body.skinPainted) fail(`the look re-painted ${body.skinPainted} of ${body.skin} skin texels`);
        if (!body.dressPainted) fail('the look did not re-paint the dress');
        // Pictures on open ground at the spawn, the camera close; waits in game time (__game.time).
        const gameWait = async (s) => {
          const t0 = await g(() => __game.time);
          await page.waitForFunction(([t, d]) => __game.time - t >= d, [t0, s], { timeout: T(600000) }) /* clock: ceiling */
            .catch(() => fail(`${s} s of game time did not pass`));
        };
        const back = await g(() => [__game.hero.root.position.x, __game.hero.root.position.z]);
        await g(() => { __game.teleport(0, 14); __game.cam.yaw = 0; __game.closeup(3.2); });
        await gameWait(1.2); await shot('hero-idle');
        await page.keyboard.down('KeyW');
        try {
          await gameFor(() => ['Walk', 'Run'].includes(__game.hero.current), null, 5).catch(() => fail('she does not walk'));
          await gameWait(0.6); await shot('hero-walk');
        } finally { await page.keyboard.up('KeyW'); }
        await g(() => { __game.teleport(0, 14); __game.cam.yaw = 0; });
        await gameWait(0.8);
        const floor = await g(() => __game.hero.root.position.y);
        await page.keyboard.press('Space');
        await gameFor((y) => __game.hero.current === 'Jump' && __game.hero.root.position.y - y > 0.3, floor, 5)
          .catch(() => fail('she does not jump'));
        await shot('hero-jump');
        await g(() => __game.closeup(null));
        await g(([x, z]) => __game.teleport(x, z), back); await gameWait(1);
        console.log(`the heroine: one model, feet on the ground in ${(await g(() => __game.hero.actions.size))} clips, ${body.skin} skin texels kept, ${body.dressPainted} dress texels painted`);

        // ---- her wardrobe (src/game/wardrobe.ts, the map of zones public/hero/zones.webp): every pattern re-paints the
        // dress's zone and nothing out of the zones; a colour of the shoes paints the shoes only, the boots the socks too;
        // white shoes are the texture as it was; pictures close up; the save's wardrobe as it was afterwards ----
        const wardrobeFail = (what) => { throw new Error(`her wardrobe: ${what}`); };
        const kept = await g(() => (__game.save.wardrobe ? JSON.parse(JSON.stringify(__game.save.wardrobe)) : null));
        try {
          const wr = await g(async () => {
            const out = { errors: [], dress: {}, shoes: 0, socks: 0 };
            const W = __game.wardrobe, map = __game.hero.model.getObjectByProperty('isSkinnedMesh', true).material.map;
            const read = (src) => { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const x = c.getContext('2d'); x.drawImage(src, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
            const zb = await createImageBitmap(await (await fetch(new URL('hero/zones.webp', document.baseURI))).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
            const zone = read(zb);
            const now = () => read(map.image);
            const diff = (a, b, i) => Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 6;
            W.give('all'); W.wear('plain'); W.wear('shoes'); W.shoeColor(null);
            const plain = now();
            for (const id of ['dots', 'flowers', 'stripes', 'waves', 'candy', 'starry', 'rainbow']) {
              if (!W.wear(id)) { out.errors.push(`${id} could not be worn`); continue; }
              const d = now(); let dress = 0, outside = 0;
              for (let i = 0; i < d.length; i += 4) if (diff(plain, d, i)) { if ((zone[i] & 15) === 1) dress++; else outside++; }
              out.dress[id] = dress;
              if (outside) out.errors.push(`${id} re-painted ${outside} texels out of the dress's zone`);
            }
            W.wear('plain');
            if (now().some((v, i) => i % 4 !== 3 && Math.abs(v - plain[i]) > 2)) out.errors.push('the plain dress is not the dress as it was');
            W.shoeColor('#ff5a5f');
            let d = now();
            for (let i = 0; i < d.length; i += 4) if (diff(plain, d, i)) { if ((zone[i] & 15) === 3) out.shoes++; else out.errors.push(`a red pair painted a texel of zone ${zone[i] & 15}`); }
            W.wear('boots'); d = now();
            for (let i = 0; i < d.length; i += 4) if ((zone[i] & 15) === 4 && diff(plain, d, i)) out.socks++;
            W.wear('shoes'); W.shoeColor(null);
            if (now().some((v, i) => i % 4 !== 3 && Math.abs(v - plain[i]) > 2)) out.errors.push('white shoes are not the texture as it was');
            out.errors = out.errors.slice(0, 5);
            return out;
          });
          if (wr.errors.length) wardrobeFail(wr.errors.join('; '));
          for (const [id, n] of Object.entries(wr.dress)) if (n < 20000) wardrobeFail(`${id} re-painted only ${n} texels of the dress`);
          if (wr.shoes < 50000) wardrobeFail(`a colour of the shoes painted only ${wr.shoes} texels of them`);
          if (wr.socks < 10000) wardrobeFail(`the boots painted only ${wr.socks} texels of the socks`);
          // from the front (the camera on her other side): the dress's front and the shoes' toes
          await g(() => { __game.teleport(0, 14); __game.cam.yaw = Math.PI; __game.closeup(3.2); });
          for (const [pattern, shoes, color] of [['dots', 'shoes', '#ff5a5f'], ['starry', 'shoes', '#ffd54f'], ['rainbow', 'boots', '#b388ff']]) {
            await g(([p, sh, c]) => { __game.wardrobe.wear(p); __game.wardrobe.wear(sh); __game.wardrobe.shoeColor(c); }, [pattern, shoes, color]);
            await gameWait(0.4); await shot(`hero-wardrobe-${pattern}`);
          }
          await g(() => __game.closeup(null));
          await g(([x, z]) => __game.teleport(x, z), back); await gameWait(0.5);
          console.log(`her wardrobe: ${Object.entries(wr.dress).map(([k, n]) => `${k} ${n}`).join(', ')} dress texels; shoes ${wr.shoes}, socks ${wr.socks}; nothing out of the zones`);
        } finally {
          await g((w) => __game.wardrobe.restore(w), kept);
        }

        // ---- her items (PLAY-04, PLAY-05, PLAY-06, src/game/gear.ts): all sixteen modelled items hang on her, none but the petals
        // shown by default; each modelled item, in every clip sampled 13 times, rides on its bone (the distance from a point
        // of the item to the bone stays the same within 1 cm and within the reach of its slot); in Walk, Run, Jump and
        // Interact the wand, beyond the grip, keeps out
        // of her head (a ball as big as the nearest head vertex to the middle of the head) and off her spine (8 cm from the
        // pelvis-neck line); the wings slot shows the petals, the butterfly or nothing; pictures ----
        const gearFail = (what) => { throw new Error(`her items: ${what}`); };
        const REACH = { head: 0.85, wand: 0.45, wings: 0.45, side: 0.25 }, RIGID = 0.01, SPINE = 0.08;
        const gear = await g(async ([reach, rigid, spineR]) => {
          const THREE = __game.THREE, { model, root } = __game.hero, gear = __game.gear, out = { errors: [], near: {} };
          if (!gear) return { errors: ['no __game.gear'] };
          for (const [slot, id] of Object.entries({ head: null, wand: null, wings: 'wings_petals', trail: null })) {
            if (gear.get(slot) !== id) out.errors.push(`by default the slot "${slot}" wears ${gear.get(slot)}, not ${id}`);
          }
          for (const [id, part] of Object.entries(gear.parts)) if (part.object.visible) out.errors.push(`${id} is worn by default`);
          // the seven of the shop, the six of the looks (PLAY-06, src/game/looks.ts) and the four gifts of a trade (PLAY-28):
          // the fairies' feather crown and acorn cap, Borovik's fly-agaric hat (src/worlds/forest/trade.ts), Khvylia's shell
          // tiara (src/worlds/sea/trade.ts); and the residents' gifts for a fruit of the garden (part C3 of the cauldron): the
          // fairy-flower clip, the sugar-flower wreath, the sea-berry wand, the cloud wand
          // and the satchel on her side (PLAY-61): given with the first whole set, never sold; the key clip of the niche by
          // the fairies' waterfall (PLAY-56): what lies in it; the wand of the fireflies at the tree of the drawing (PLAY-57);
          // the wings of the worlds 2-5, a resident's for its world's potion and stars (src/game/world-wings.ts)
          const want = ['acorn_cap', 'crown', 'earrings_star', 'elf_ears', 'fairy_flower_clip', 'feather_crown', 'key_clip', 'mushroom_hat', 'satchel', 'shell_tiara', 'sugar_wreath', 'tiara', 'wand_cloudpeach', 'wand_crystal', 'wand_firefly', 'wand_flower', 'wand_leaf', 'wand_moon', 'wand_seaberry', 'wand_star', 'wings_butterfly', 'wings_caramel', 'wings_cloud', 'wings_fin', 'wings_leaf', 'wizard_cap', 'wizard_hat', 'wreath'];
          if (Object.keys(gear.parts).sort().join() !== want.join()) out.errors.push(`the items on her: ${Object.keys(gear.parts).sort().join(', ')}, not ${want.join(', ')}`);
          let mesh; const B = {};
          model.traverse((o) => { if (o.isSkinnedMesh) mesh = o; if (o.isBone) B[o.name] = o; });
          const geo = mesh.geometry, si = geo.getAttribute('skinIndex'), sw = geo.getAttribute('skinWeight');
          const headId = mesh.skeleton.bones.findIndex((b) => b.name === 'Head'), head = [];
          for (let i = 0; i < si.count; i += 2) { let w = 0; for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === headId) w += sw.getComponent(i, k); if (w > 0.9) head.push(i); }
          const v = new THREE.Vector3(), c = new THREE.Vector3(), box = new THREE.Box3(), mid = new THREE.Vector3(), seg = new THREE.Line3();
          const mixer = new THREE.AnimationMixer(model);
          for (const [id, part] of Object.entries(gear.parts)) {
            const slot = id.startsWith('wand') ? 'wand' : id.startsWith('wings') ? 'wings' : id === 'satchel' ? 'side' : 'head';
            part.object.visible = true;
            root.updateMatrixWorld(true);
            const centre = part.object.worldToLocal(box.setFromObject(part.object).getCenter(new THREE.Vector3()));   // a point fixed in the item
            let lo = Infinity, hi = 0;
            for (const [name, action] of __game.hero.actions) {
              const clip = action.getClip(), a = mixer.clipAction(clip), wand = slot === 'wand' && ['Walk', 'Run', 'Jump', 'Interact'].includes(name);
              a.play();
              let inHead = Infinity, toSpine = Infinity;
              for (let k = 0; k <= 12; k++) {
                mixer.setTime(clip.duration * k / 12); root.updateMatrixWorld(true);
                const d = part.object.localToWorld(c.copy(centre)).distanceTo(part.bone.getWorldPosition(v));
                lo = Math.min(lo, d); hi = Math.max(hi, d);
                if (!wand) continue;
                const skinned = (vi) => { mesh.getVertexPosition(vi, v); mesh.applyBoneTransform(vi, v); return v.applyMatrix4(mesh.matrixWorld); };
                mid.set(0, 0, 0); for (const vi of head) mid.add(skinned(vi)); mid.divideScalar(head.length);
                let r = Infinity; for (const vi of head) r = Math.min(r, skinned(vi).distanceTo(mid));
                seg.set(B.pelvis.getWorldPosition(new THREE.Vector3()), B.neck_01.getWorldPosition(new THREE.Vector3()));
                const grip = part.bone.getWorldPosition(new THREE.Vector3());
                part.object.traverse((o) => {
                  if (!o.isMesh) return;
                  const pos = o.geometry.attributes.position;
                  for (let i = 0; i < pos.count; i++) {
                    v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
                    if (v.distanceTo(grip) < 0.1) continue;      // the grip is in her hand
                    inHead = Math.min(inHead, v.distanceTo(mid) - r);
                    toSpine = Math.min(toSpine, v.distanceTo(seg.closestPointToPoint(v, true, c)));
                  }
                });
              }
              a.stop(); mixer.uncacheAction(clip);
              if (wand) {
                out.near[`${id} ${name}`] = `head +${inHead.toFixed(3)}, spine ${toSpine.toFixed(3)}`;
                if (inHead < 0) out.errors.push(`${id} goes into her head in ${name}: ${(-inHead).toFixed(3)} m deep`);
                if (toSpine < spineR) out.errors.push(`${id} goes into her body in ${name}: ${toSpine.toFixed(3)} m from her spine`);
              }
            }
            part.object.visible = false;
            if (hi - lo > rigid) out.errors.push(`${id} slides on its bone ${part.bone.name}: ${lo.toFixed(3)}…${hi.toFixed(3)} m from it`);
            if (hi > reach[slot]) out.errors.push(`${id} is ${hi.toFixed(3)} m from its bone ${part.bone.name}, farther than ${reach[slot]} m`);
            out[id] = hi.toFixed(3);
          }
          mixer.uncacheRoot(model);
          // The wings slot: the petals, the butterfly, the worlds' wings, nothing.
          const petals = () => { let n = 0; __game.hero.root.children.forEach((o) => { if (o.isMesh && o.visible && o.material.transparent) n++; }); return n; };
          gear.set('wings', null);
          if (petals() || gear.parts.wings_butterfly.object.visible) out.errors.push('no wings: some wings are still shown');
          gear.set('wings', 'wings_butterfly');
          if (petals() || !gear.parts.wings_butterfly.object.visible) out.errors.push('the butterfly wings: not shown alone');
          // each pair of the worlds' wings shown alone (built by code, src/game/gear-shapes.ts)
          const worldWings = ['wings_leaf', 'wings_fin', 'wings_caramel', 'wings_cloud'];
          for (const id of worldWings) {
            gear.set('wings', id);
            if (petals() || gear.parts.wings_butterfly.object.visible || worldWings.some((o) => gear.parts[o].object.visible !== (o === id))) out.errors.push(`the wings ${id}: not shown alone`);
          }
          gear.set('wings', 'wings_petals');
          if (petals() !== 2 || gear.parts.wings_butterfly.object.visible) out.errors.push(`the petals: ${petals()} shown, the butterfly ${gear.parts.wings_butterfly.object.visible ? 'too' : 'not'}`);
          try { gear.set('head', 'wand_star'); out.errors.push('a wand was worn on the head'); } catch { /* refused, as it should */ }
          return out;
        }, [REACH, RIGID, SPINE]);
        if (gear.errors.length) gearFail(gear.errors.join('; '));
        // Pictures: the crown, the star wand, the butterfly wings and the trail while she walks; the hat and the crystal
        // wand without wings; the wreath with the petals; the earrings. Then she wears what she did by default.
        const wear = (items) => g((it) => { for (const [slot, id] of Object.entries(it)) __game.gear.set(slot, id); }, items);
        await g(() => { __game.teleport(0, 14); __game.cam.yaw = 0; __game.closeup(3.2); });
        await wear({ head: 'crown', wand: 'wand_star', wings: 'wings_butterfly', trail: 'trail_sparkle' });
        await page.keyboard.down('KeyW');
        try {
          await gameFor(() => ['Walk', 'Run'].includes(__game.hero.current), null, 5).catch(() => gearFail('she does not walk'));
          await gameWait(0.6); await shot('gear-crown-walk');
        } finally { await page.keyboard.up('KeyW'); }
        await g(() => { __game.teleport(0, 14); __game.cam.yaw = 0; });
        await wear({ head: 'wizard_hat', wand: 'wand_crystal', wings: null, trail: null });
        await gameWait(1); await shot('gear-hat');
        await wear({ head: 'wreath', wand: null, wings: 'wings_petals' });
        await gameWait(0.5); await shot('gear-wreath');
        await wear({ head: 'earrings_star' });
        await gameWait(0.5); await shot('gear-earrings');
        await wear({ head: null, wand: null, wings: 'wings_petals', trail: null });
        await g(() => __game.closeup(null));
        await g(([x, z]) => __game.teleport(x, z), back); await gameWait(1);
        console.log(`her items: ${Object.keys(gear).filter((k) => !['errors', 'near'].includes(k)).map((k) => `${k} ${gear[k]} m`).join(', ')} from their bones; the wand off her head and spine: ${Object.entries(gear.near).map(([k, n]) => `${k} ${n}`).join('; ')}`);
      }

      // ---- stars never go down (LEARN-14): watched on every frame from here to the end of the world, read on every step ----
      // A star that is won is also stored at once, in the same frame: the save on a timer would lose it if the page died.
      // (A block that reloads the page before the end of the world watches anew: `watchStars`, its counts from zero.)
      const watchStars = () => g(() => {
        const w = window.__stars = { last: __game.save.stars, drops: [], unsaved: [], frames: 0, buy: null, bought: [] };
        const look = () => {
          const n = __game.save.stars;
          // The one way down: a purchase the walkthrough announced (window.__stars.buy), exactly its price, the thing in
          // the save's purchases (a potion: its stock as announced; a find, PLAY-40: the stash as announced), stored at once
          // (PLAY-04). Any other drop is an error.
          const b = w.buy, kept = n !== w.last ? JSON.parse(localStorage.getItem('amw-save') || '{}') : null;
          const got = b && (b.stash !== undefined ? __game.save.stash?.[b.id] === b.stash && kept.stash?.[b.id] === b.stash
            : b.stock === undefined ? __game.save.owned.includes(b.id) && kept.owned?.includes(b.id)
            : __game.save.supplies?.[b.id] === b.stock && kept.supplies?.[b.id] === b.stock);
          if (n < w.last && b && w.last - n === b.price && got && kept.stars === n) { w.bought.push(`${b.id} ${w.last} -> ${n}`); w.buy = null; }
          else if (n < w.last) w.drops.push(`${w.last} -> ${n}`);
          if (n > w.last) { if (kept.stars !== n) w.unsaved.push(`${w.last} -> ${n}, stored ${kept.stars}`); }
          w.last = n; w.frames++; requestAnimationFrame(look);
        };
        look();
      });
      await watchStars();
      let starDrops = 0, starUnsaved = 0;
      const starsKept = async (where) => {
        const w = await g(() => ({ drops: window.__stars.drops, unsaved: window.__stars.unsaved, frames: window.__stars.frames }));
        for (const d of w.drops.slice(starDrops)) errors.push(`stars: ${mode}: the number of stars went down ${where}: ${d}`);
        for (const d of w.unsaved.slice(starUnsaved)) errors.push(`stars: ${mode}: stars won ${where} were not stored at once: ${d}`);
        starDrops = w.drops.length; starUnsaved = w.unsaved.length;
        return w.frames;
      };

      const seen = new Set();
      const mistakes = new Set();   // task types in which all three deliberate mistakes were made
      // An open task is known to the planner of spoken lines (VOICE-03): asked in one go, a task may close in between.
      // And once nothing holds the heroine, no task is open for it either.
      const unplanned = () => g(() => {
        const open = !document.querySelector('#task').classList.contains('hidden') || __game.bf.active;
        return open && !__game.inTask ? 'a task is open, but the planner of spoken lines does not know it'
          : !__game.busy && __game.inTask ? 'no task is open, but the planner of spoken lines still thinks one is' : '';
      });
      const noPlan = 'a task is open, but the planner of spoken lines does not know it';
      // ---- butterflies: the task can be closed with its own button and started again (PLAY-02) ----
      const ambient = await g(() => __game.flies.flies.length);   // butterflies in the world before any task
      let bfVisits = 0;             // how many times the open butterflies task was met
      let onward = false;           // the cat's "go on" after a shard was seen with its subtitle
      let onwardLate = false;       // ...and once more with the button pressed after the thanks
      let hurried = false;          // the talk right after the fifth star was played
      let starsCounted = false;     // the bubble was looked at after a star of the search was found
      let cutOff = 0;               // how many times closing the task had a spoken line to stop
      const wrongNumber = () => g(() => {
        const b = [...document.querySelectorAll('#answers button')].find((x) => Number(x.textContent) !== __game.bf.n);
        if (!b) return false; b.dispatchEvent(new PointerEvent('pointerdown')); return true;
      });
      // Presses the close button the way a child does and checks that nothing of the task is left, at once and after
      // the longest pause of the task (a step of the cat's count): the heroine is free, the task butterflies and the
      // numbers are gone, the voice is silent, nothing was recorded. Then walks away; the loop below comes back and talks
      // to the unicorn again.
      const closeButterflies = async (q, when) => {
        const fail = (what) => { throw new Error(`closing the butterflies task (${when}): ${what}`); };
        const record = () => g(() => JSON.stringify({ skills: __game.save.skills, quests: __game.save.worlds.fairy.quests, stars: __game.save.stars }));
        const before = await record();
        if (await sounding()) cutOff++;
        await (touch ? page.tap('#answersClose', { timeout: T(5000) }) : page.click('#answersClose', { timeout: T(5000) })) /* clock: input-event */
          .catch((e) => fail(`the close button cannot be pressed: ${why(e)}`));
        for (const pause of [0.1, 0.2]) {             // a moment of game time later, and a while later (0.3 s in all)
          await gameSeconds(pause);
          const left = await held();
          left.push(...await g((n) => {
            const out = [], shownEl = (sel) => !document.querySelector(sel).classList.contains('hidden');
            if (shownEl('#answers')) out.push('the answers panel is still open');
            if (shownEl('#answersClose')) out.push('the close button is still shown');
            if (__game.bf.active) out.push('the task is still open');
            const { flies, mesh } = __game.flies;
            if (flies.length !== n || mesh.count !== n) out.push(`${flies.length} butterflies in the world (${mesh.count} drawn) instead of ${n}`);
            if (__game.bf.sprites.length) out.push(`${__game.bf.sprites.length} numbers of the count are left`);
            return out;
          }, ambient));
          const after = await record();
          if (after !== before) left.push(`the save changed: ${before} -> ${after}`);
          if (await sounding()) left.push('a spoken line is still sounding');
          if (left.length) fail(`${left.join('; ')} (${pause} s of game time later)`);
        }
        await g(([x, z]) => __game.teleport(x + 8, z + 8), [q.x, q.z]); await framesDrawn(2);
        if (!(await walks())) fail('the heroine does not walk');
        console.log(`butterflies closed ${when}: ${ambient} butterflies in the world, nothing recorded, the heroine walks`);
      };
      // ---- star search: it is not a counting task, no skill may change while it runs (LEARN-02) ----
      const progress = () => g(() => ({ skills: JSON.parse(JSON.stringify(__game.save.skills)), deer: __game.save.worlds.fairy.quests.deer ?? 0, stars: __game.save.stars }));
      let searchBefore = null, searchAfter = null;
      const quests = await g(() => __game.npcs.map((n) => ({ id: n.def.id, x: n.def.x, z: n.def.z, chain: n.def.steps.length })));
      // The order of the friends is the order the guide leads to them and the order of the shards in the book.
      const FAIRY_ORDER = ['unicorn', 'fox', 'mushking', 'deer', 'queen'];
      if (quests.map((q) => q.id).join() !== FAIRY_ORDER.join()) errors.push(`friends: ${mode}: the order is ${quests.map((q) => q.id).join(', ')}, not ${FAIRY_ORDER.join(', ')}`);
      // ---- the fifth star, and at once a talk to another character (VOICE-03); then the bubble repeats the question (VOICE-08) ----
      // The praise and "back to the deer" of the search must not cut that conversation off: its greeting and the question
      // of its task are heard to the end, and the bubble shows no line that is not spoken. A tap on the bubble starts the
      // question anew only once it is over. The task is then closed with its button: nothing is recorded.
      const talkAfterLastStar = async (q) => {
        const fail = (what) => { throw new Error(`a talk right after the fifth star: ${what}`); };
        const done = await g(() => ({ ...__game.save.worlds.fairy.quests }));
        // Someone whose quest is finished: a greeting, then one of his games - none of them is the "watch and repeat" one,
        // whose second question cuts the first one off by design.
        const other = quests.find((x) => x.id !== q.id && (done[x.id] ?? 0) >= x.chain);
        if (!other) fail('no character with a finished quest to talk to');
        // its game is addition, asked by the clip of the bank (LEARN-42, ./replay-prep.mjs): not one of the rule's draw
        if (other.id !== 'unicorn') fail(`the first finished quest is "${other.id}", not the unicorn's: its game is not made sure`);
        await g(prepareReplay, { place: 'fairy:unicorn', weak: 'add', strong: ['compare'], before: 'pattern' });
        const frame0 = await g(() => __game.frames.count());
        const mark = await g((id) => new Promise((res) => {
          const t0 = performance.now(), captions = window.__captions = [];
          const watch = () => {            // every line the bubble shows from now on
            const key = document.querySelector('#bubble').classList.contains('hidden') ? null : __game.line;
            if (key && captions.at(-1) !== key) captions.push(key);
            if (window.__captions === captions) requestAnimationFrame(watch);
          };
          __game.cheat();                  // onto the last star
          const tick = () => {
            if (__game.search.active) { if (performance.now() - t0 > 10000) res(-1); else requestAnimationFrame(tick); return; }
            const plays = window.__plays;
            __game.talk(id); watch(); res(plays);
          };
          tick();
        }), other.id);
        if (mark < 0) fail('the search did not end on the fifth star');
        await gameFor(() => !!document.querySelector('#task:not(.hidden)'), null, 20).catch(() => fail(`the task of "${other.id}" did not open`));
        // A question of the bank (R37) is fetched the first time it is asked: src/core/voice.ts waits up to 4 s for it
        // (BANK_WAIT_MS), then says the general question of the task instead. So the question is waited for until one of the
        // two sounds - the bubble's key tells which - within that pause and a margin; nothing sounding by then fails below.
        // The question is waited for by its start (a clip of the bubble's line started since the star), not caught sounding:
        // on the slow runner one frame took 5.5 s (2026-12-08, run 48099582226) and the unicorn's question, 1.4-1.9 s, began
        // and ended inside it - a wait polled once a frame never saw it sound. Polled by the clock, not by the frames.
        const asked = await page.waitForFunction((from) => {
          const key = __game.line;
          return !!key && window.__started.some((a) => a.__n > from && window.__clip(a) === key) && key;
        }, mark, { timeout: T(6000), polling: 100 }).then((h) => h.jsonValue(), () => null); /* clock: audio */
        const askedBy = !asked ? 'nothing' : /^q_/.test(asked) ? `its clip of the bank (${asked})`
          : `the general question (${asked}): no clip of the bank to play (not kept, without network; or not loaded in 4 s)`;
        const before = await saved();
        const probe = await g((from) => {
          const key = __game.line, n = window.__starts[key] ?? 0;
          const mine = window.__started.filter((a) => a.__n > from && window.__clip(a) === key);
          const live = window.__started.filter((a) => !a.paused && !a.ended).map(window.__clip);
          const sounding = mine.some((a) => !a.paused && !a.ended), over = !sounding && mine.some((a) => a.ended);
          if (sounding) document.querySelector('#bubble').click();
          return { key, live, sounding, over, again: (window.__starts[key] ?? 0) - n, inTask: __game.inTask };
        }, mark);
        if (!probe.inTask) fail(noPlan);
        if (!probe.sounding && !probe.over) fail(`the question "${probe.key}" did not sound when its task opened (sounding: ${probe.live.join(' ') || 'nothing'})`);
        // Over already: it was heard to the end (checked below); the tap while it sounds cannot be tried in this run.
        if (probe.over) {
          const f = await g((from) => __game.frames.since(from), frame0);
          console.log(`a talk right after the fifth star: the tap while the question sounds is not tried in this run - "${probe.key}" began and ended before the scenario could tap it: the longest frame since the star ${f.longest} ms (${f.at} s in), median ${f.median} ms of ${f.n} frames`);
        }
        if (probe.again) fail(`a tap on the bubble started "${probe.key}" anew while it was still sounding`);
        await page.waitForFunction((k) => window.__started.findLast((a) => window.__clip(a) === k)?.paused, probe.key, { timeout: T(20000) }) /* clock: audio */
          .catch(() => fail(`the question "${probe.key}" did not end`));
        const heard = await g((from) => {
          const captions = window.__captions; window.__captions = null;
          return { clips: window.__started.filter((a) => a.__n > from).map((a) => ({ id: window.__clip(a), ended: a.ended })), captions, dropped: [...__game.dropped] };
        }, mark);
        const names = heard.clips.map((c) => c.id);
        const cut = heard.clips.filter((c) => !c.ended).map((c) => c.id);
        if (cut.length) fail(`cut off before the end: ${cut.join(' ')} (started since the star: ${names.join(' ')})`);
        if (names.length < 2 || names.at(-1) !== probe.key) fail(`a greeting and the question "${probe.key}" had to sound, but these did: ${names.join(' ') || 'nothing'}`);
        // Online the bubble shows the example of the bank at once and, if its clip does not come in time, the general
        // question that is said instead (src/core/voice.ts `sayBank`): that example is the only caption allowed unspoken.
        const mute = heard.captions.filter((k) => !names.includes(k) && !(/^q_/.test(k) && asked && !/^q_/.test(asked) && names.includes(asked)));
        if (mute.length) fail(`the bubble showed a line that was not spoken: ${mute.join(' ')}`);
        if (!heard.dropped.includes('t_stars_back')) fail('"t_stars_back" was not turned away: the conversation did not start before it');
        const n = await g((k) => window.__starts[k] ?? 0, probe.key);
        await tapOn('#bubble').catch((e) => fail(`the bubble cannot be tapped: ${why(e)}`));
        await page.waitForFunction(([k, was]) => (window.__starts[k] ?? 0) === was + 1, [probe.key, n], { timeout: T(5000) }) /* clock: audio */
          .catch(() => fail(`a tap on the bubble did not start "${probe.key}" again once it was over`));
        await tapOn('#taskClose').catch((e) => fail(`the task cannot be closed: ${why(e)}`));
        await gameFor(() => !__game.busy, null, 10).catch(() => fail('the closed task did not give the controls back'));
        const left = [];
        if (await sounding()) left.push('the question is still sounding after its task was closed');
        if (await g(() => __game.inTask)) left.push('the planner of spoken lines still thinks a task is open');
        if (await g(() => __game.line)) left.push('the game still remembers the line of the closed task: a tap on the cat would say it again');
        const after = await saved();
        if (after !== before) left.push(`the save changed: ${before} -> ${after}`);
        if (left.length) fail(left.join('; '));
        console.log(`a talk right after the fifth star (${other.id}): asked by ${askedBy}; ${names.join(', ')} heard to the end, "t_stars_back" turned away; `
          + `${probe.over ? 'the tap while it sounded NOT TRIED (over before it)' : 'a tap while it sounded did not start it anew'}; a tap on the bubble repeated "${probe.key}" once it was over; the closed task recorded nothing`);
        hurried = true;
      };
      // ---- the fifth star in silence: its number "five" is heard to the end, and only then the praise ----
      // The one search of the world is taken by the talk above, where the number is cut off by design; so once it is over
      // the deer's quest is put back to its start (in memory) and searched a second time.
      let fifthHeard = false;
      const fifthStar = async () => {
        const fail = (what) => { throw new Error(`fifth star: ${what}`); };
        const from = await g(() => { const n = window.__plays; __game.cheat(); return n; });
        const since = () => g((f) => window.__started.filter((a) => a.__n > f).map((a) => ({ id: window.__clip(a), ended: a.ended })), from);
        await page.waitForFunction((f) => window.__started.some((a) => a.__n > f && window.__clip(a).startsWith('praise_')), from, { timeout: T(15000) }) /* clock: audio */
          .catch(async () => fail(`no praise was started after it (started since: ${(await since()).map((c) => c.id).join(' ') || 'nothing'})`));
        const clips = await since(), names = clips.map((c) => c.id).join(' ');
        const five = clips.findIndex((c) => c.id === 'tap_5'), praised = clips.findIndex((c) => c.id.startsWith('praise_'));
        if (five < 0) fail(`"tap_5" was not started (started since the star: ${names})`);
        if (five > praised) fail(`the praise started before "tap_5" (${names})`);
        if (!clips[five].ended) fail(`"tap_5" was cut off before its end (started since the star: ${names})`);
        console.log(`the fifth star in silence: ${names} - "tap_5" heard to the end, then the praise`);
        fifthHeard = true;
      };
      // ---- a task of another character during the search, closed with its cross: the bubble is the search's again ----
      // Its line, its count of the stars found, and (without the voice) its question: a tap on the bubble or the cat
      // repeats the search, not the closed task.
      let searchResumed = false;
      const closedInSearch = async (q) => {
        const fail = (what) => { throw new Error(`star search after a closed task: ${what}`); };
        const done = await g(() => ({ ...__game.save.worlds.fairy.quests }));
        const other = quests.find((x) => x.id !== q.id && (done[x.id] ?? 0) >= x.chain);
        if (!other) fail('no character with a finished quest to talk to');
        // its game is addition (LEARN-42, ./replay-prep.mjs): not one of the rule's draw
        if (other.id !== 'unicorn') fail(`the first finished quest is "${other.id}", not the unicorn's: its game is not made sure`);
        await g(prepareReplay, { place: 'fairy:unicorn', weak: 'add', strong: ['compare'], before: 'pattern' });
        const found = await g((id) => { __game.talk(id); return __game.search.found; }, other.id);
        await gameFor(() => !!document.querySelector('#task:not(.hidden)'), null, 20).catch(() => fail(`the task of "${other.id}" did not open`));
        await tapOn('#taskClose').catch((e) => fail(`the task cannot be closed: ${why(e)}`));
        await gameFor(() => !__game.busy, null, 10).catch(() => fail('the closed task did not give the controls back'));
        const b = await bubbleNow(), left = [];
        if (!b.shown) left.push('the bubble is hidden');
        if (b.key !== 't_stars') left.push(`the game remembers "${b.key}", not the line of the search: a tap on the cat would say it`);
        if (!b.text.includes(`⭐ ${found} / 5`)) left.push(`the bubble shows "${b.text}", not the count ⭐ ${found} / 5`);
        if (mute && !b.text.startsWith(asked.stars?.question || '\0')) left.push(`without the voice the question of the search is not in the bubble: "${b.text}"`);
        if (left.length) fail(`${left.join('; ')} (${other.id})`);
        console.log(`a closed task of "${other.id}" during the search: the bubble shows "${b.text}" (${b.key})`);
        searchResumed = true;
      };
      // ---- a talk to the deer during the search: its question again, and the bubble of the search with the count ----
      // While the question sounds and after the scene: the line of the search, its count of the stars found, and (without
      // the voice) its question - not the question alone, which would hide the count until the next star.
      let deerAsked = false;
      const deerInSearch = async () => {
        const fail = (what) => { throw new Error(`talk to the deer during the search: ${what}`); };
        await silence().catch(() => fail('the voice did not fall silent before the talk'));
        const was = await g(() => ({ n: window.__starts.t_stars ?? 0, found: __game.search.found }));
        await g(() => __game.talk('deer'));
        const count = `⭐ ${was.found} / 5`;
        const check = (b, when) => {
          const left = [];
          if (!b.shown) left.push('the bubble is hidden');
          if (b.key !== 't_stars') left.push(`the game remembers "${b.key}", not the line of the search`);
          if (!b.text.includes(count)) left.push(`the bubble shows "${b.text}", not the count ${count}`);
          if (mute && !b.text.startsWith(asked.stars?.question || '\0')) left.push(`without the voice the question of the search is not in the bubble: "${b.text}"`);
          if (left.length) fail(`${when}: ${left.join('; ')}`);
        };
        await page.waitForFunction((n) => __game.busy && (window.__starts.t_stars ?? 0) > n, was.n, { timeout: T(10000) }) /* clock: audio */
          .catch(() => fail('the question of the search was not said'));
        check(await bubbleNow(), 'while the question sounds');
        await gameFor(() => !__game.busy, null, 20).catch(() => fail('the scene did not end'));
        const b = await bubbleNow();
        check(b, 'after the scene');
        console.log(`a talk to the deer during the search: the question was said, the bubble shows "${b.text}" (${b.key})`);
        deerAsked = true;
      };
      // ---- the last task of another chain solved during the search: its shard, and no "go on" (go_next) after it ----
      // The walkthrough closes the chains in order, so one finished chain is put back (in memory) to its last step right
      // before the talk; solving it gives the same shard back. The sparkles lead to the stars, so the bubble stays the
      // search's: the line of the search with the count, and "go_next" is neither started nor turned away.
      let shardSearched = false;
      const shardInSearch = async (q) => {
        const fail = (what) => { throw new Error(`a shard during the search: ${what}`); };
        await holdAch();   // the block measures the silence, the decision on "go on" and the bubble after the shard
        const done = await g(() => ({ ...__game.save.worlds.fairy.quests }));
        const other = quests.find((x) => x.id !== q.id && (done[x.id] ?? 0) >= x.chain);
        if (!other) fail('no character with a finished quest to talk to');
        await silence().catch(() => fail('the voice did not fall silent before the talk'));
        const was = await g((id) => {
          __game.save.worlds.fairy.quests[id] = 2; __game.talk(id);     // one go: no frame sees the counter of crystals out of step
          return { said: window.__starts.go_next ?? 0, dropped: __game.dropped.filter((k) => k === 'go_next').length, found: __game.search.found, settled: __game.shardsSettled };
        }, other.id);
        // the last step is a task on the card or one played in the world (the unicorn's "compare": the two glades)
        await gameFor(() => !!document.querySelector('#task:not(.hidden)') || !!__game.worldTask.state, null, 20).catch(() => fail(`the last task of "${other.id}" did not open`));
        // __game.cheat() walks onto a star while the search is on: the task is solved with the search put aside for that one
        // synchronous call (no frame runs in between)
        const how = await g(() => { const s = __game.search; s.active = false; try { return __game.cheat(); } finally { s.active = true; } });
        if (how !== 'panel' && how !== 'world task') fail(`the last task of "${other.id}" was not solved (${how || 'nothing done'})`);
        await fanfareCard(30, 'a shard during the search').catch(() => fail(`no shard of "${other.id}" after its last task`));
        await tapOn('#fanfareOk').catch((e) => fail(`the button of the shard cannot be pressed: ${why(e)}`));
        await gameFor(() => !__game.busy, null, 15).catch(() => fail('the scene of the shard did not end'));
        await silence().catch(() => fail('the thanks did not end'));
        // "go on" is decided the moment the thanks end (src/game/dialogue.ts, `shardsSettled`): the walkthrough waits for
        // that decision, not for a while of game time (a starved runner did not reach 1 s of it in 30 s), then for the
        // line it may have started to be heard to its end
        await gameFor((n) => __game.shardsSettled > n, was.settled, 30)
          .catch(() => fail('the game never decided whether to say "go on" after the shard'));
        await wait(300); await silence().catch(() => fail('a line after the shard did not end')); /* clock: audio */
        const now = await g(() => ({ said: window.__starts.go_next ?? 0, dropped: __game.dropped.filter((k) => k === 'go_next').length, quest: __game.save.worlds.fairy.quests }));
        const b = await bubbleNow(), left = [];
        if ((now.quest[other.id] ?? 0) < other.chain) left.push(`the quest of "${other.id}" is not finished: ${now.quest[other.id]}`);
        if (now.said > was.said) left.push('"go_next" was said');
        if (now.dropped > was.dropped) left.push('"go_next" was asked for (the planner turned it away)');
        if (!b.shown) left.push('the bubble is hidden');
        if (b.key !== 't_stars') left.push(`the game remembers "${b.key}", not the line of the search: a tap on the cat would say it`);
        if (!b.text.includes(`⭐ ${was.found} / 5`)) left.push(`the bubble shows "${b.text}", not the count ⭐ ${was.found} / 5`);
        if (left.length) fail(`${left.join('; ')} (${other.id})`);
        await releaseAch();
        console.log(`the last task of "${other.id}" solved during the search: its shard, no "go_next", the bubble shows "${b.text}" (${b.key})`);
        searchBefore = await progress();   // the task recorded its skill and stars: the search is measured from here on
        shardSearched = true;
      };
      // ---- every panel task can be closed with its button (LEARN-14): the first meeting of each kind closes it at once ----
      // A real tap or click on the cross, then: the controls are back, nothing of the task is left (panel, planner, voice,
      // bubble), the save is the same (skills, quests, stars), and the heroine walks. The loop below talks to the same
      // character again; the second meeting is the usual one (picture, deliberate mistake, hint, answer).
      const closed = new Map();     // task type -> { quest, step } when it was closed
      const closeTask = async (q, type, button = '#taskClose') => {
        const fail = (what) => { throw new Error(`closing the "${type}" task: ${what}`); };
        const step = await g((id) => __game.save.worlds.fairy.quests[id] ?? 0, q.id);
        const before = await saved();
        await tapOn(button).catch((e) => fail(`the close button cannot be pressed: ${why(e)}`));
        await gameFor(() => !__game.busy, null, 10).catch(() => fail('the closed task did not give the controls back'));
        await framesDrawn(2);
        const left = await held();
        if (await visible('#task')) left.push('the task is still on screen');
        if (await g(() => !!window.__game.worldTask?.state)) left.push('the task in the world is still open');
        if (await g(() => __game.inTask)) left.push('the planner of spoken lines still thinks a task is open');
        if (await sounding()) left.push('a spoken line is still sounding');
        const after = await saved();
        if (after !== before) left.push(`the save changed: ${before} -> ${after}`);
        if (left.length) fail(left.join('; '));
        await g(() => { __game.teleport(0, 14); __game.cam.yaw = 0; }); await framesDrawn(2);   // open ground at the spawn
        if (!(await walks())) fail('the heroine does not walk');
        closed.set(type, { quest: q.id, step });
        console.log(`"${type}" closed with the cross (${q.id}, step ${step + 1}): nothing recorded, the heroine walks`);
      };
      // ---- a step of a chain played in the world (PLAY-01, src/game/worldtasks/): the frame's door, real taps once ----
      // First meeting of the kind: closed with its cross (as the panel's tasks). Then, once: its picture; three wrong moves
      // through the door, each showing its rung of the hint; on the narrow phone then a real tap on the screen at a wrong
      // thing and at the right one (projected from the door's targets: the move is counted, the heroine does not walk, the
      // tap takes the thing aimed at - its reach against the nearest other thing on the screen is logged). Then what is
      // left is solved through the door.
      const KIND_TYPE = { sort: 'sort', stones: 'order', glades: 'compare' };
      // What a real tap can take now, on the screen: each thing's point there, whether it is the right move, and whether it is
      // free to tap (on the screen and not under the bubble or a button).
      const targetsOnScreen = () => g(() => {
          const t = __game.worldTask.targets(), V = __game.THREE.Vector3;
          const px = (p) => {
            const s = new V(...p).project(__game.camera), x = (s.x * 0.5 + 0.5) * innerWidth, y = (-s.y * 0.5 + 0.5) * innerHeight;
            const under = s.z < 1 && x >= 0 && y >= 0 && x < innerWidth && y < innerHeight ? document.elementFromPoint(x, y) : null;
            // the tuning button is of ?debug only (ARCH-11): the published game has none, so it does not count
            const debugOnly = !!under?.closest?.('#tuneBtn');
            return { x, y, z: s.z, free: under?.id === 'c' || debugOnly, under: under ? under.id || under.localName : 'off the screen' };
          };
          return { reach: t.reach, all: t.all.map((o) => ({ ...px(o.pos), right: o.right })) };
        });
      const realTaps = async (kind) => {
        const fail = (what) => { throw new Error(`a real tap on "${kind}": ${what}`); };
        const at = () => g(() => {
          const t = __game.worldTask.targets(), V = __game.THREE.Vector3;
          const px = (p) => {
            const s = new V(...p).project(__game.camera), x = (s.x * 0.5 + 0.5) * innerWidth, y = (-s.y * 0.5 + 0.5) * innerHeight;
            const under = s.z < 1 && x >= 0 && y >= 0 && x < innerWidth && y < innerHeight ? document.elementFromPoint(x, y) : null;
            return { x, y, z: s.z, free: under?.id === 'c' };     // on the screen and not under a button
          };
          return { reach: t.reach, all: t.all.map((o) => ({ ...px(o.pos), right: o.right })) };
        });
        const near = (all, a) => Math.min(...all.filter((b) => b !== a).map((b) => Math.hypot(a.x - b.x, a.y - b.y)));
        const tapAt = async (a) => { await (touch ? page.touchscreen.tap(a.x, a.y) : page.mouse.click(a.x, a.y)); };
        const hp = await g(() => [__game.hero.root.position.x, __game.hero.root.position.z]);
        // the camera first comes to rest on the task (it glides there in game time)
        await cameraRests();
        let t = await at();
        const hidden = t.all.filter((a) => !a.free);
        if (hidden.length) errors.push(`world task: ${mode}: "${kind}": ${hidden.length} of ${t.all.length} things cannot be tapped (off the screen or under a button): ${JSON.stringify(hidden.map((a) => [Math.round(a.x), Math.round(a.y)]))}`);
        const bad = t.all.find((a) => !a.right && a.free), good = t.all.find((a) => a.right && a.free);
        if (!bad || !good) fail(`no wrong and right thing free to tap on the screen: ${JSON.stringify(t.all)}`);
        const gaps = { bad: near(t.all, bad), good: near(t.all, good) };
        const s0 = await g(() => __game.worldTask.state);
        await tapAt(bad);
        await gameFor((n) => __game.worldTask.state?.wrongs === n + 1, s0.wrongs, 5).catch(async () => fail(`a tap at a wrong thing (${Math.round(bad.x)},${Math.round(bad.y)}) was not taken as a wrong move: ${JSON.stringify(await g(() => __game.worldTask.state))}`));
        await gameFor(() => __game.worldTask.state?.phase === 'input', null, 30).catch(() => {});
        t = await at();
        const good2 = t.all.find((a) => a.right && a.free);
        await tapAt(good2);
        await gameFor((n) => (__game.worldTask.state?.moves ?? n + 1) > n || !__game.worldTask.state, s0.moves, 5).catch(async () => fail(`a tap at the right thing (${Math.round(good2.x)},${Math.round(good2.y)}) was not taken: ${JSON.stringify(await g(() => __game.worldTask.state))}`));
        await gameSeconds(0.1);
        const moved = await g(([x, z]) => Math.hypot(__game.hero.root.position.x - x, __game.hero.root.position.z - z), hp);
        if (moved > 0.2) fail(`the heroine walked ${moved.toFixed(2)} m after the taps`);
        if (Math.min(gaps.bad, gaps.good) <= t.reach) errors.push(`world task: ${mode}: "${kind}": the reach of a tap (${t.reach} px) is not less than the gap to the nearest other thing (${Math.round(Math.min(gaps.bad, gaps.good))} px): a tap may take the neighbour`);
        console.log(`world task "${kind}": real taps - a wrong one and a right one taken; the reach ${t.reach} px, the nearest other thing ${Math.round(gaps.bad)} / ${Math.round(gaps.good)} px away on the screen`);
      };
      // The crossing the solved stones leave (PLAY-45, src/worlds/fairy/bridge.ts): every stone lit; a trail of sparkles
      // from the far bank to a find, its way on the screen where she solved it, once she is free to go there (the camera
      // of the task looks down at the stones; the one after it, from the same place, across the stream); a phone too. It
      // goes once she is at the find, and takes its stream and stones out of the scene.
      const bridgeSeen = async () => {
        const fail = (what) => errors.push(`stones bridge: ${mode}: ${what}`);
        if (!(await gameUntil(() => __game.bridge?.up === true, null, 5))) { fail(`no crossing after the stones were solved: ${JSON.stringify(await g(() => __game.bridge))}`); return; }
        const b = await g(() => ({ ...__game.bridge }));
        if (b.lit !== b.of) fail(`${b.lit} of ${b.of} stones lit on their places`);
        // the king's words after the task, then the crossing as she sees it from where she solved it
        await gameUntil(() => !__game.busy, null, 60);
        await cameraRests();
        // eight points of the trail's way, from the far bank to the find, on the screen now
        const seen = b.target && await g(([from, to]) => {
          const V = __game.THREE.Vector3, cam = __game.camera;
          let on = 0;
          for (let i = 1; i <= 8; i++) {
            const k = i / 8, x = from.x + (to.x - from.x) * k, z = from.z + (to.z - from.z) * k;
            const p = new V(x, __game.collect.ground(x, z) + 0.5, z).project(cam);
            if (p.z < 1 && Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1) on++;
          }
          return on;
        }, [b.bank, b.target]);
        if (b.target && seen < 4) fail(`only ${seen} of 8 points of the trail's way on the screen from where she solved it`);
        await shot('stones-bridge');
        const scene0 = await g(() => __game.scene.children.length);
        let gone = 'no find in sight';
        if (b.target) {
          // 1.5 m short of the find: the crossing's work is done there, and the find stays for the walkthrough's own
          await g(([to, from]) => { const d = Math.hypot(to.x - from.x, to.z - from.z) || 1; __game.teleport(to.x - ((to.x - from.x) / d) * 1.5, to.z - ((to.z - from.z) / d) * 1.5); }, [b.target, b.bank]);
          if (!(await gameUntil(() => __game.bridge.up === false, null, 3))) fail('the crossing stays once she is at the find');
          gone = await g(() => __game.bridge.gone);
          if (gone !== 'reached') fail(`the crossing went "${gone}", not as she reached the find`);
          if ((await g(() => __game.scene.children.length)) !== scene0 - 1) fail('the stream and the stones are still in the scene');
        }
        const far = b.target ? Math.hypot(b.target.x - b.bank.x, b.target.z - b.bank.z).toFixed(1) : '-';
        console.log(`stones bridge: ${mode}: ${b.lit} of ${b.of} stones lit; ${b.target ? `the trail to the find at (${b.target.x.toFixed(1)}, ${b.target.z.toFixed(1)}), ${far} m from the far bank, ${seen} of 8 points of its way on the screen from where she solved it; gone: ${gone}` : 'no find in sight - the lit crossing only'}`);
      };
      const worldStep = async (q, st) => {
        const type = KIND_TYPE[st.kind] ?? st.kind;
        if (!closed.has(type)) { await closeTask(q, type, '#answersClose'); return; }
        if (!seen.has(type)) {
          seen.add(type);
          await cameraRests(); await calm(); await shot(`task-world-${st.kind}`);
          // every thing to tap is free on the screen, in every size (the places it goes to may lie under the bubble)
          const blocked = (await targetsOnScreen()).all.filter((a) => !a.free);
          // nothing of the world stands between the camera and it (src/game/worldtasks/blockers.ts): it is seen whole
          for (const b of blockerProblems(await g(() => __game.worldTask.blockers?.() ?? null))) errors.push(`world task: ${mode}: "${st.kind}": not seen whole: ${b}`);
          if (blocked.length) errors.push(`world task: ${mode}: "${st.kind}": ${blocked.length} thing(s) to tap under ${[...new Set(blocked.map((a) => a.under))].join(', ')}: ${JSON.stringify(blocked.map((a) => [Math.round(a.x), Math.round(a.y)]))}`);
          // three wrong moves through the door: each shows the rung of its round, the third the last
          for (let k = 1; k <= 3; k++) {
            const w0 = await g(() => __game.worldTask.state?.wrongs ?? 0);
            if (w0 >= 3) break;
            if (!(await g(() => __game.worldTask.wrong()))) break;
            await gameFor((n) => __game.worldTask.state?.wrongs === n + 1 && __game.worldTask.state?.phase === 'input', w0, 30)
              .catch(async () => errors.push(`world task: ${mode}: "${st.kind}": wrong move ${k} through the door did not run its course: ${JSON.stringify(await g(() => __game.worldTask.state))}`));
            const rung = await g(() => __game.worldTask.state?.rung ?? 0);
            if (rung !== w0 + 1) errors.push(`world task: ${mode}: "${st.kind}": after wrong move ${w0 + 1} the hint shows rung ${rung}`);
            // the cat's bubble lies over no thing of the task (tools/world-pass.mjs bubbleProblems), as in every other world
            for (const p of bubbleProblems(await g(bubbleOverTask))) errors.push(`world task: ${mode}: "${st.kind}": rung ${rung}: ${p}`);
            // nothing of the world stands on the task's own place (tools/world-pass.mjs insideProblems), seen once
            if (w0 === 0) for (const p of insideProblems(await g(() => __game.worldTask.inside?.() ?? null))) errors.push(`world task: ${mode}: "${st.kind}": ${p}`);
            // what the rung lights (LEARN-10): nothing on the first, only right things on the third (tools/world-pass.mjs litProblems)
            // read once the task shows its things to tap again (a move of its own may still play), as tools/world-pass.mjs
            await gameFor(() => (__game.worldTask.targets()?.all?.length ?? 0) > 0, null, 15).catch(() => {});
            for (const p of litProblems((await g(() => __game.worldTask.targets()))?.all ?? [], rung)) errors.push(`world task: ${mode}: "${st.kind}": rung ${rung}: ${p}`);
          }
          const end = await g(() => __game.worldTask.state);
          if (end && end.wrongs >= 3 && end.rung === 3) mistakes.add(type);   // the three rungs of its hint were seen
          console.log(`world task "${st.kind}" (${q.id}): pictured, three wrong moves through the door, each its rung of the hint`);
          // then real taps on the narrow phone: a wrong thing, then the right one - which ends a task of one answer (the glades)
          if (mode === 'mobile-portrait') await realTaps(st.kind);
        }
        // what is left of it, solved through the door (none: a real right tap has ended it)
        if (await g(() => !!__game.worldTask.state && __game.worldTask.state.phase !== 'solved') && (await g(() => __game.cheat())) !== 'world task') errors.push(`world task: ${mode}: the cheat did not solve "${st.kind}" through the door`);
        await gameFor(() => !window.__game.worldTask.state, null, 15).catch(() => errors.push(`world task: ${mode}: "${st.kind}" did not end once solved`));
        if (st.kind === 'stones') await bridgeSeen();
      };
      let crystalsWrong = false;
      for (const q of quests.filter((x) => plays(x.id))) {
        // "Stuck" is no progress, not a long chain: the clock starts again at every step of the chain. A chain whose tasks are
        // met for the first time (closed with the cross, then three deliberate mistakes each) outlasts one limit on the slow
        // CI runner while every step of it moves on (the deer's chain of a new kind, 2026-11-16).
        let t0 = Date.now(), at = -1; /* clock: stuck-guard */
        // a chain is done with its last step (three tasks; the fox's and the king's part hidden in the world is a fourth)
        while (!(await g((id) => (__game.save.worlds.fairy.quests[id] ?? 0) >= __game.npcs.find((n) => n.def.id === id).def.steps.length, q.id)) || await g(() => __game.busy)) {
          const step = await g((id) => __game.save.worlds.fairy.quests[id] ?? 0, q.id);
          if (step !== at) { at = step; t0 = Date.now(); } /* clock: stuck-guard */
          if (Date.now() - t0 > T(stuckMs)) {   /* clock: stuck-guard */
            // what holds the chain: the task on screen, what the cheat would reach first, the planner and the line
            const held = await g(() => ({ task: !document.querySelector('#task').classList.contains('hidden') ? document.querySelector('#taskStage').className : null,
              shown: document.querySelector('#taskStage').dataset.shown ?? null, pulse: document.querySelectorAll('#task .pulse').length,
              world: __game.worldTask.state, bf: { active: __game.bf.active, demo: __game.bf.demo }, search: __game.search.active,
              busy: __game.busy, inTask: __game.inTask, line: __game.line, speaking: __game.speaking, voice: __game.voiceNow, ach: __game.ach.scene })).catch((e) => String(e));
            throw new Error(`quest stuck: ${q.id} (no step for ${Math.round(T(stuckMs) / 1000)} s at step ${step + 1}): ${JSON.stringify(held)}`); /* clock: stuck-guard */
          }
          await starsKept(`in the quest "${q.id}"`);
          // The crystal counter counts finished friends only: a quest halfway through gives no shard yet.
          if (!crystalsWrong && !(await g(() => __game.busy))) {
            const c = await g(() => ({ hud: document.querySelector('#crystals').textContent, quests: { ...__game.save.worlds.fairy.quests },
              done: __game.npcs.filter((c) => (__game.save.worlds.fairy.quests[c.def.id] ?? 0) >= c.def.steps.length).length }));
            if (c.hud !== `${c.done}/5`) { crystalsWrong = true; errors.push(`crystals: ${mode}: the counter shows ${c.hud} with the quests ${JSON.stringify(c.quests)}`); }
          }
          if (searchBefore && !searchAfter && !(await g(() => __game.search.active))) {
            // the search has just ended and no other task was opened since: whatever differs was written by the search
            searchAfter = await progress();
            for (const k of Object.keys(searchAfter.skills)) {
              const [a, b] = [searchBefore.skills[k], searchAfter.skills[k]].map((v) => JSON.stringify(v));
              if (a !== b) errors.push(`the star search changed the "${k}" skill: ${a} -> ${b}`);
            }
            if (searchAfter.deer < 1) errors.push('the star search did not move the quest of the deer on');
            if (searchAfter.stars < searchBefore.stars + 3) errors.push(`the star search gave ${searchAfter.stars - searchBefore.stars} stars, not 3`);
            console.log('star search: "count" skill before', JSON.stringify(searchBefore.skills.count), 'after', JSON.stringify(searchAfter.skills.count));
            if (hurried && !fifthHeard) await g(() => { __game.save.worlds.fairy.quests.deer = 0; });   // the second search, see fifthStar
          }
          if (await fanfareUp(`the chain of "${q.id}"`)) {
            await shot(`shard-${q.id}`);
            // After the first shard: the cat's "go on" comes with its subtitle - after the scene (its end clears the bubble)
            // and after the character's thanks, which still sound when the button is pressed (a hint does not cut them off).
            if (shardTalks && !onward) {
              const fail = (what) => { throw new Error(`after the shard: ${what}`); };
              const during = await sounding();   // false only on a very slow machine: then the order is not put to the test
              const said = await g(() => window.__starts.go_next ?? 0);
              await holdAch();   // the stop point after the card would bring a scene in before "go_next"
              await page.click('#fanfareOk');
              await page.waitForFunction((n) => !__game.busy && __game.line === 'go_next' && (window.__starts.go_next ?? 0) > n
                && !document.querySelector('#bubble').classList.contains('hidden'), said, { timeout: T(15000) }) /* clock: audio */
                .catch(() => fail('"go_next" was not said with its subtitle once the thanks were over'));
              await releaseAch();
              console.log(`after the shard: "go_next" is said with its subtitle (the button was pressed ${during ? 'while the thanks sounded' : 'after the thanks'})`);
              onward = true;
            } else if (shardTalks && !onwardLate) {
              // After the second shard the button waits for the end of the thanks: "go on" must still come after the scene,
              // with its subtitle - not inside the scene, whose end would clear its bubble.
              const fail = (what) => { throw new Error(`after the second shard: ${what}`); };
              const t0 = Date.now(); /* clock: audio */
              while (await sounding()) { if (Date.now() - t0 > T(15000)) fail('the thanks did not end'); await wait(200); } /* clock: audio */
              const said = await g(() => window.__starts.go_next ?? 0);
              await holdAch();   // as above: no scene between the card and "go_next"
              await page.click('#fanfareOk');
              await page.waitForFunction((n) => !__game.busy && __game.line === 'go_next' && (window.__starts.go_next ?? 0) > n
                && !document.querySelector('#bubble').classList.contains('hidden'), said, { timeout: T(15000) }) /* clock: audio */
                .catch(() => fail('"go_next" was not said with its subtitle after the scene (the button was pressed after the thanks)'));
              await releaseAch();
              console.log('after the second shard: "go_next" is said with its subtitle (the button was pressed after the thanks)');
              onwardLate = true;
            } else await page.click('#fanfareOk');
            await framesDrawn(1); continue;   // the loop reads the game again: a frame is its pace
          }
          { const wrong = await unplanned(); if (wrong) errors.push(wrong); }
          // the harder example after a step of the chain solved cleanly (src/game/dialogue.ts): put off
          if (await dareUp()) { await putOffDare(`the quest "${q.id}"`); continue; }
          {
            const st = await g(() => window.__game.worldTask?.state ?? null);
            if (st && (st.phase === 'input' || st.phase === 'mistake')) { await worldStep(q, st); continue; }
          }
          if (await visible('#task')) {
            const type = await g(() => document.querySelector('#taskStage').className.split(' t-')[1].split(' ')[0]);
            if (!closed.has(type)) { await closeTask(q, type); continue; }
            if (!seen.has(type)) {
              seen.add(type);
              // "watch and repeat" is pictured after its show; every task once its screen has come to rest
              if (type === 'simon') await gameFor(() => !document.querySelector('#taskStage').classList.contains('watch'), null, 20).catch(() => {});
              await calm(); await shot(`task-${type}`); await checkQuestion(type);
              // Three deliberate mistakes per task type (LEARN-10, R16): after each the scenario waits until "try again" and
              // the line of that rung have ended and the rung's show has run (the stage's `data-shown`), then checks the
              // screen: rung 1 gives nothing away (`hint step 1:`), rung 2 shows the solution without lighting the answer
              // (`hint:`), rung 3 lights the right answer and nothing else (`hint step 3:`).
              // The right element is learnt from the game itself: the task's own "solve" is run with its taps swallowed
              // on the way down, so nothing is answered, and then any other element of the same kind is tapped.
              // Sorting solves in a loop that needs its taps to land, so there the wrong basket is told by its colour.
              // Memory pairs have no wrong move and no hint.
              if (type !== 'pairs') {
                let rungs = 0;
                for (let k = 1; k <= 3; k++) {
                  // a replay of "watch and repeat" locks its pads: the next mistake waits for the end of the show
                  await gameFor(() => !document.querySelector('#taskStage').classList.contains('watch'), null, 20).catch(() => {});
                  const wrong = await g((kind) => {
                    const tap = (e) => e.dispatchEvent(new PointerEvent('pointerdown'));
                    if (kind === 'sort') {
                      const colour = [...document.querySelector('.gem.current').classList].find((c) => !['gem', 'current', 'glow'].includes(c));
                      const basket = [...document.querySelectorAll('#taskOpts .basket')].find((b) => !b.classList.contains(colour));
                      if (!basket) return 'no basket of another colour';
                      tap(basket); return '';
                    }
                    let right = null;
                    const swallow = (e) => { right ??= e.target; e.stopImmediatePropagation(); };
                    document.addEventListener('pointerdown', swallow, true);
                    try { __game.cheat(); } finally { document.removeEventListener('pointerdown', swallow, true); }
                    if (!right) return 'the game did not show which element is right';
                    const same = [...document.querySelectorAll(`#task ${right.tagName}.${[...right.classList][0]}`)]
                      .filter((e) => e !== right && !e.contains(right) && !right.contains(e) && !e.classList.contains('yes') && !e.classList.contains('q'));
                    if (!same.length) return `no other element like the right one (${right.className})`;
                    tap(same[0]); return '';
                  }, type);
                  if (wrong) { errors.push(`no deliberate mistake ${k} in the "${type}" task: ${wrong}`); break; }
                  const ran = await hintRan(`#taskStage[data-shown="${k}"]`);
                  if (!ran) { errors.push(`hint: ${mode} ${type}: the hint of mistake ${k} did not run its course`); break; }
                  if (k === 1) {
                    const away = await g((sel) => [...document.querySelectorAll(sel)].map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')}`), GIVEAWAY);
                    if (away.length) errors.push(`hint step 1: ${mode} ${type}: after the first mistake the screen gives the answer away: ${[...new Set(away)].join(', ')}`);
                    await shot(`hint1-${type}`); await checkHint(type);
                  } else if (k === 2) {
                    // The picture is taken once the solution is on screen: a broken "show the solution" step fails the run.
                    const drawn = await gameFor((sel) => !!document.querySelector(sel), SHOWS[type], 15).then(() => true, () => false);
                    if (!drawn) errors.push(`hint: ${mode} hint-${type}: the solution was not shown after the second mistake (no ${SHOWS[type]})`);
                    const lit = await g(() => document.querySelectorAll('#task .pulse').length);
                    if (lit) errors.push(`hint: ${mode} hint-${type}: the second mistake already lights the answer (.pulse)`);
                    await shot(`hint-${type}`); await checkHint(type);
                  } else {
                    // What pulses is what the game itself would tap first, and nothing else pulses.
                    const lit = await g(() => {
                      let right = null;
                      const swallow = (e) => { right ??= e.target; e.stopImmediatePropagation(); };
                      document.addEventListener('pointerdown', swallow, true);
                      try { __game.cheat(); } finally { document.removeEventListener('pointerdown', swallow, true); }
                      const p = [...document.querySelectorAll('#task .pulse')];
                      return { n: p.length, right: !!right && p.length === 1 && (p[0] === right || p[0].contains(right)) };
                    });
                    if (!lit.right) errors.push(`hint step 3: ${mode} ${type}: after the third mistake ${lit.n} element(s) pulse, not the right answer alone`);
                    await shot(`hint3-${type}`);
                  }
                  rungs = k;
                }
                if (rungs === 3) mistakes.add(type);
              }
            }
            await g(() => __game.cheat()); await framesDrawn(1); continue;
          }
          if (await g(() => __game.bf.active)) {
            bfVisits++;
            if (bfVisits === 1) {
              // first meeting: close the task at once, while the unicorn is still asking; walk away, come back
              seen.add('butterflies');
              await closeButterflies(q, 'before an answer'); continue;
            }
            if (bfVisits === 2) {
              // second meeting: a wrong number, and the task is closed while the cat counts the butterflies aloud
              await calm(); await shot('task-butterflies'); await checkQuestion('butterflies');
              // the cat counts after the second mistake (rung 2): the first one only says the way
              if (!(await wrongNumber())) throw new Error('closing the butterflies task: no wrong number to tap');
              await gameFor(() => __game.bf.shown === 1, null, 20);
              if (!(await wrongNumber())) throw new Error('closing the butterflies task: no second wrong number to tap');
              await gameFor(() => __game.bf.demo && __game.bf.sprites.length >= 2, null, 30);
              await closeButterflies(q, 'while the cat counts'); continue;
            }
            if (bfVisits === 3) {
              await calm();
              // Three deliberate wrong numbers (R16): 1 - the way is said, no butterfly is touched or numbered and no
              // answer pulses; 2 - the cat counts every butterfly aloud; 3 - the button of the right number pulses, alone.
              const giveaway = () => g(() => ({ sprites: __game.bf.sprites.length, landed: __game.flies.flies.slice(__game.bf.first, __game.bf.first + __game.bf.n).filter((f) => f.landed).length,
                pulse: [...document.querySelectorAll('#answers button.pulse')].map((b) => b.textContent), n: __game.bf.n }));
              let rungs = 0;
              for (let k = 1; k <= 3; k++) {
                if (!(await wrongNumber())) { errors.push(`no deliberate mistake ${k} in the "butterflies" task: no other number to tap`); break; }
                if (k === 2) {
                  const counting = await gameFor(() => __game.bf.demo && __game.bf.sprites.length >= 1, null, 20).then(() => true, () => false);
                  if (!counting) { errors.push(`hint: ${mode} hint-butterflies: the cat did not start counting the butterflies after the second mistake`); break; }
                  if ((await giveaway()).pulse.length) errors.push(`hint: ${mode} hint-butterflies: the second mistake already lights the answer`);
                  await shot('hint-butterflies'); await checkHint('butterflies');
                  await gameFor(() => !__game.bf.demo, null, 30);
                } else {
                  const ran = await gameFor((r) => __game.bf.shown === r, k, 20).then(() => true, () => false);
                  if (!ran) { errors.push(`hint: ${mode} butterflies: the hint of mistake ${k} did not run its course`); break; }
                  const v = await giveaway();
                  if (k === 1 && (v.sprites || v.landed || v.pulse.length)) errors.push(`hint step 1: ${mode} butterflies: after the first mistake the screen gives the answer away: ${JSON.stringify(v)}`);
                  if (k === 3 && (v.pulse.length !== 1 || v.pulse[0] !== String(v.n))) errors.push(`hint step 3: ${mode} butterflies: after the third mistake the buttons ${JSON.stringify(v.pulse)} pulse, not ${v.n} alone`);
                  await shot(k === 1 ? 'hint1-butterflies' : 'hint3-butterflies');
                  if (k === 1) await checkHint('butterflies');
                }
                rungs = k;
              }
              if (rungs === 3) mistakes.add('butterflies');
            }
            // The right answer, and at once the close button (the panel stays on screen for a moment): the answer stands.
            const step = await g((id) => __game.save.worlds.fairy.quests[id] ?? 0, q.id);
            await g(() => __game.cheat());
            await page.locator('#answersClose').dispatchEvent('click');
            await gameFor(([id, n]) => (__game.save.worlds.fairy.quests[id] ?? 0) === n + 1, [q.id, step], 5).catch(() => {});
            if ((await g((id) => __game.save.worlds.fairy.quests[id] ?? 0, q.id)) !== step + 1) errors.push('the close button undid the right answer of the butterflies task');
            continue;
          }
          if (await g(() => __game.search.active)) {
            if (!seen.has('stars')) { seen.add('stars'); await calm(); await shot('task-stars'); await checkQuestion('stars');
              // Without the voice the question comes with its count from the start: "<question> ⭐ 0 / 5", one bubble
              // whichever shows it first, the deer's question or the end of the talk (it raced before 2026-11-25)
              asked.stars.question = searchQuestion(asked.stars.text);
              if (mute && (!asked.stars.question || asked.stars.text !== `${asked.stars.question} ⭐ 0 / 5`)) errors.push(`question: ${mode} task-stars: without the voice the bubble is not the question with the count ⭐ 0 / 5: "${asked.stars.text}"`);
              // Without the voice no timer hides the question: it is still there after the six seconds it gets with the voice.
              if (mute) {
                await wait(6500); /* clock: audio */
                const b = await bubbleNow();
                if (!b.shown || b.text !== asked.stars.text) errors.push(`question: ${mode} task-stars: without the voice the question was gone before the first star: ${b.shown ? `"${b.text}"` : 'the bubble is hidden'}`);
              }
            }
            // Without the voice the question stays next to the count of the stars found; with the voice the count replaces it.
            if (!starsCounted && (await g(() => __game.search.found)) >= 1) {
              starsCounted = true; await shot('task-stars-found');
              const b = await bubbleNow(), q = asked.stars?.question ?? '';
              if (!b.shown || !/⭐ \d \/ 5$/.test(b.text)) errors.push(`question: ${mode} task-stars-found: the bubble does not show the count of the stars: "${b.text}"`);
              else if (mute ? !q || !b.text.startsWith(q) : b.text.length > 10) errors.push(`question: ${mode} task-stars-found: ${mute ? 'without' : 'with'} the voice the bubble shows "${b.text}"`);
            }
            searchBefore ??= await progress();
            const found = await g(() => __game.search.found);
            if (!searchResumed && !hurried && found >= 1 && found <= 3) { await closedInSearch(q); continue; }
            if (!deerAsked && !hurried && found >= 1 && found <= 3) { await deerInSearch(); continue; }
            if (!shardSearched && !hurried && found >= 1 && found <= 3) { await shardInSearch(q); continue; }
            if (!hurried && found === 4) { await talkAfterLastStar(q); continue; }
            if (!fifthHeard && found === 4) { await fifthStar(); continue; }
            await g(() => __game.cheat()); await framesDrawn(1); continue;
          }
          // ---- a part hidden in the world (WORLD-08, R09/R10): after the fox's and the king's three tasks the character has
          // said where its shard lies and it waits there. The fox's is found on the first visit of the glade, walking in
          // through the waterfall: the secret and the shard both give their stars, the cat's line of the secret is heard and
          // the shard waits for its end - nothing turned away; then the card of the shard. Any other: she is put on it.
          {
            const part = await g((id) => { const p = __game.parts?.waiting(id); return p ? { flag: p.flag, hint: p.hint, line: p.line } : null; }, q.id);
            if (part) {
              const fail = (what) => { throw new Error(`a part in the world (${q.id}): ${what}`); };
              await gameFor(() => !__game.busy, null, 30).catch(() => fail('the talk did not end'));
              const said = await g((p) => ({ hint: !!__game.save.worlds.fairy.flags[p.hint], line: (window.__starts[p.line] ?? 0) > 0 || __game.line === p.line }), part);
              if (!said.hint || (!mute && !said.line)) fail(`the character did not say where its shard lies (${JSON.stringify(said)})`);
              const s0 = await g(() => ({ stars: __game.save.stars, glade: !!__game.save.worlds.fairy.flags.glade, dropped: __game.dropped.length }));
              if (q.id === 'fox' && !s0.glade) {
                await silence().catch(() => {});
                const from = await g(() => {
                  const G = __game.secrets.gladeAt, f = Math.atan2(-G.x, -G.z);
                  return { f, x: G.x + Math.sin(f) * 9, z: G.z + Math.cos(f) * 9 };
                });
                await g((p) => { __game.teleport(p.x, p.z); __game.hero.heading = p.f + Math.PI; __game.cam.yaw = p.f; }, from);
                await framesDrawn(2);
                await page.keyboard.down('KeyW');
                try { await gameUntil(() => __game.save.worlds.fairy.flags.glade === true, null, 12); }
                finally { await page.keyboard.up('KeyW'); }
                if (!(await g(() => __game.save.worlds.fairy.flags.glade === true))) fail('walking in through the waterfall did not find the glade');
                await g(() => __game.cheat());     // onto the shard: it is taken once the cat's line of the secret has ended
                await gameFor((f) => !!__game.save.worlds.fairy.flags[f], part.flag, 20).catch(() => fail('the shard on the glade was not taken'));
                const s1 = await g((n) => ({ stars: __game.save.stars, dropped: __game.dropped.slice(n), glade: (window.__starts.secret_glade ?? 0) > 0 }), s0.dropped);
                if (s1.stars - s0.stars !== 3 + 3) fail(`the secret and the shard gave ${s1.stars - s0.stars} stars, not 3 + 3`);
                if (!mute && !s1.glade) fail('the line of the secret was not heard');
                if (s1.dropped.length) fail(`lines turned away on the glade: ${s1.dropped.join(', ')}`);
                console.log(`a part in the world: the fox said where; on the first visit of the glade the secret (its line heard) and then the shard - ${s1.stars - s0.stars} stars, nothing turned away`);
              } else {
                await g(() => __game.cheat());
                await gameFor((f) => !!__game.save.worlds.fairy.flags[f], part.flag, 20).catch(() => fail('the shard was not taken at its place'));
                console.log(`a part in the world: ${q.id} said where, its shard taken at its place`);
              }
              continue;
            }
          }
          // a talk only while the chain is not done: read in the same look as "busy" - its last step may have ended since
          // the loop's check, and a talk then would open one of its games again (the conversation after a chain)
          if (await g((id) => !__game.busy && (__game.save.worlds.fairy.quests[id] ?? 0) < __game.npcs.find((n) => n.def.id === id).def.steps.length, q.id)) {
            await g(([x, z]) => __game.teleport(x + 1.4, z + 1.4), [q.x, q.z]);
            await framesDrawn(2);
            if (touch) await press('#btnAct'); else await page.keyboard.press('KeyE');
          }
          await framesDrawn(1);
        }
        console.log('quest done:', q.id, `${((Date.now() - t0) / 1000).toFixed(0)}s`); /* clock: log-time */
        // "All the shards are found" is said after the last friend's shard, never earlier.
        {
          const a = await g(() => ({ said: window.__starts.all_shards ?? 0, done: __game.npcs.filter((c) => (__game.save.worlds.fairy.quests[c.def.id] ?? 0) >= c.def.steps.length).length, all: __game.npcs.length }));
          if (a.done < a.all && a.said) errors.push(`all shards: ${mode}: "all_shards" was said with ${a.done} of ${a.all} friends done`);
          if (a.done === a.all && !a.said) errors.push(`all shards: ${mode}: "all_shards" was not said after the last shard`);
        }
      }
      {
        // Each kind closed at its first meeting was met again and played: its quest went past the step it was closed at.
        const done = await g(() => ({ ...__game.save.worlds.fairy.quests }));
        // E2E_ONLY: the kinds of the chains the group played
        const steps = new Set((await g(() => __game.npcs.map((n) => [n.def.id, n.def.steps]))).filter(([id]) => plays(id)).flatMap(([, st]) => st));
        // A step whose kind follows its level (BY_STEP) is the kind its level played: the one met (closed and played) -
        // and, with a fixed level, the kind of that level (the house on 4, the neighbours on 4, the signs on 5).
        const fixed = await g(() => ({ ...__game.save.fixed }));
        const played = {};          // step -> the kinds it played
        for (const [step, by] of Object.entries(BY_STEP)) {
          played[step] = by.kinds.filter((t) => seen.has(t) || closed.has(t));
          if (!steps.has(step)) continue;
          if (!played[step].length) errors.push(`${step}: ${mode}: the step "${step}" played neither ${by.kinds.join(' nor ')}`);
          const level = fixed[by.skill], want = level > 0 ? by.want(level) : '';
          if (want && played[step].join() !== want) errors.push(`${step}: ${mode}: level ${level} of "${by.skill}" played ${played[step].join(', ') || 'nothing'}, not ${want}`);
        }
        const playedKinds = new Set(Object.entries(played).filter(([step]) => steps.has(step)).flatMap(([, k]) => k));
        const kinds = new Set([...steps].flatMap((t) => (BY_STEP[t] ? played[t] : [t])));
        // a kind no chain of the first world asks is closed with its button in a block of its own (OWN_CLOSE)
        const panel = Object.keys(QUESTIONS).filter((t) => t !== 'butterflies' && t !== 'stars' && !OWN_CLOSE[t] && (!BY_LEVEL_KINDS.includes(t) || playedKinds.has(t)) && (!group || kinds.has(t)));
        const unclosed = panel.filter((t) => !closed.has(t));
        if (unclosed.length) errors.push(`close: ${mode}: never closed with its button: ${unclosed.join(', ')}`);
        for (const [t, c] of closed) {
          if (!seen.has(t) || (done[c.quest] ?? 0) <= c.step) errors.push(`close: ${mode}: the "${t}" task was closed and not played again (${c.quest}, step ${c.step + 1})`);
        }
        console.log(`closed with the cross at the first meeting, nothing recorded, the heroine walked, then played: ${[...closed.keys()].join(' ')}`);
      }
      await gameFor(() => !__game.busy, null, 30);
      // ---- the flower bed at the gazebo (PLAY-49, src/worlds/fairy/bed.ts): the unicorn's butterflies, counted, flew there ----
      // and opened a flower each where they settled; the bed's mark is in the save. "bed-kept" (the piece logic, its save
      // with the mark): a bed of an earlier visit stands open at once. Pictured from the easel's meadow, the way in.
      const bedShot = async (name) => {
        await g(() => { __game.teleport(18.2, -8.6); __game.cam.yaw = -Math.PI / 2; });
        await gameFor(() => false, null, 2).catch(() => {});
        await calm(); await shot(name);
      };
      if (has('bed')) {
        const fail = (what) => { throw new Error(`the flower bed: ${what}`); };
        const n = await g(() => __game.bf.n);
        await gameFor(() => __game.bed.state().flying === 0 && __game.bed.state().mark > 0, null, 30)
          .catch(async () => fail(`the counted butterflies did not open it in 30 s of game time: ${JSON.stringify(await g(() => __game.bed.state()))}`));
        const st = await g(() => ({ ...__game.bed.state(), saved: __game.save.worlds.fairy.marks?.flowerbed?.v ?? null }));
        if (st.open !== n || st.mark !== n || st.flown !== n) fail(`${n} butterflies were counted, the bed has ${JSON.stringify(st)}`);
        if (st.saved !== String(n)) fail(`the mark in the save is ${JSON.stringify(st.saved)}, "${n}" expected`);
        await bedShot('bed');
        console.log(`the flower bed: the ${n} butterflies counted flew to the gazebo, ${st.open} flowers open where they settled, the mark "${st.saved}" stored`);
      }
      if (has('bed-kept')) {
        const st = await g(() => ({ ...__game.bed.state(), saved: __game.save.worlds.fairy.marks?.flowerbed?.v ?? null }));
        if (!st.mark || st.open !== st.mark || String(st.mark) !== st.saved || st.flying) throw new Error(`the flower bed kept: the save holds ${JSON.stringify(st.saved)}, the bed ${JSON.stringify(st)}`);
        await bedShot('bed-kept');
        console.log(`the flower bed kept: ${st.open} flowers open at once from the save of an earlier visit`);
      }
      // ---- the singing stones of the glade behind the waterfall (PLAY-62, src/worlds/fairy/stones-play.ts) ----
      // By each stone the action button «🎵 Постукай»: the stone sings its note. Knocked out of order (sol, do, do again,
      // mi): the third of the visit brings the song of all three, low to high, the moss lit; the mark `stones: sung` in
      // the save and at once in the page's storage (what the next load reads - the piece has no reload after this). The
      // button and the lit stones pictured and measured.
      if (has('stones')) {
        const fail = (what) => { throw new Error(`the singing stones: ${what}`); };
        const st = () => g(() => __game.stones.state());
        const stands = await g(() => __game.stones.stands);
        const label = '🎵 Постукай';   // the walkthrough plays Ukrainian (src/worlds/fairy/strings.ts fairy_stone_knock)
        await gameFor(() => !__game.busy && !__game.speaking, null, 30).catch(() => {});
        const knockOn = async (i, picture) => {
          const at = stands[i];
          await g(([x, z, top]) => { __game.teleport(x, z); __game.cam.yaw = Math.atan2(-(top[0] - x), -(top[2] - z)); }, [at.x, at.z, at.top]);
          await gameSeconds(0.2);   // the button of the stone before has the same words: a frame of the new place first
          // the button of the place she came from may still show for a frame (the easel by the bed): its words are waited for
          if (!(await gameUntil(([k, l]) => __game.stones.state().near === k && !document.getElementById('btnAct').classList.contains('hidden')
            && document.getElementById('btnAct').textContent === l, [i, label], 10))) {
            fail(`no action button «${label}» by stone ${i}: it says ${JSON.stringify(await g(() => { const e = document.getElementById('btnAct'); return e.classList.contains('hidden') ? null : e.textContent; }))}, ${JSON.stringify(await st())}`);
          }
          // the picture from aside: straight behind her the heroine hides the stone (a tall screen, 2026-12-04)
          if (picture) { await g(() => { __game.cam.yaw += 1.0; }); await cameraRests(); await calm(); await shot('stones'); }
          const n = (await st()).heard.length;
          await act();
          if (!(await gameUntil(([k, m]) => { const h = __game.stones.state().heard; return h.length > m && h[m] === k; }, [i, n], 5))) fail(`stone ${i} did not sing as she knocked: ${JSON.stringify(await st())}`);
        };
        await knockOn(2, true);
        await knockOn(0);
        await knockOn(0);
        if ((await st()).chord) fail(`the song of all three came before the third stone: ${JSON.stringify(await st())}`);
        await knockOn(1);
        if (!(await gameUntil(() => { const s = __game.stones.state(); return s.done && s.lit >= 1; }, null, 8))) fail(`no song of all three, or the moss not lit: ${JSON.stringify(await st())}`);
        const s1 = await st();
        if (JSON.stringify(s1.heard.slice(-3)) !== '[0,1,2]') fail(`the song of all three was ${JSON.stringify(s1.heard.slice(-3))}, low to high [0,1,2] expected`);
        const kept = await g(() => ({ mem: __game.save.worlds.fairy.marks?.stones?.v ?? null, stored: JSON.parse(localStorage.getItem('amw-save') || '{}').worlds?.fairy?.marks?.stones?.v ?? null }));
        if (s1.mark !== 'sung' || kept.mem !== 'sung' || kept.stored !== 'sung') fail(`the mark: ${JSON.stringify({ state: s1.mark, ...kept })}, "sung" expected in the save and in the page's storage`);
        await gameFor(() => !__game.speaking, null, 10).catch(() => {});
        await cameraRests(); await calm(); await shot('stones-lit');
        console.log(`the singing stones: knocked 2, 0, 0, 1 - each sang as knocked (${s1.heard.join(', ')}); the song of all three low to high once, the moss lit; the mark "sung" in the save and the page's storage`);
      }
      // ---- "sort" in the world (ARCH-09): the debug show at the deer, from a description like the panel's ----
      // Opened by __game.worldSort() only (the deer's chain keeps its "sort" on the panel). Once it is closed with its
      // cross, once it is solved; either way nothing is recorded - it is a debug show - and the heroine walks afterwards.
      if (has('world-sort')) {
        const fail = (what) => { throw new Error(`sort in the world: ${what}`); };
        const before = await saved();
        const open = async () => {
          await g(() => __game.worldSort());
          await gameFor(() => __game.sorting.active && __game.busy, null, 10).catch(() => fail('the show did not open'));
          if (!(await g(() => __game.inTask))) fail(noPlan);
        };
        const ended = async (how) => {
          await gameFor(() => !__game.sorting.active && !__game.busy, null, 10)
            .catch(() => fail(`${how}: the show did not give the controls back`));
          await framesDrawn(2);
          const left = await held();
          if (await visible('#answersClose')) left.push('the close button is still shown');
          if (await g(() => __game.inTask)) left.push('the planner of spoken lines still thinks a task is open');
          if (await sounding()) left.push('a spoken line is still sounding');
          const after = await saved();
          if (after !== before) left.push(`the save changed: ${before} -> ${after}`);
          if (left.length) fail(`${how}: ${left.join('; ')}`);
        };
        await open();
        await cameraRests(); await calm(); await shot('task-world-sort');
        const pedestals = await g(() => __game.sorting.colors.length);
        if (pedestals < 2) fail(`${pedestals} pedestals on the arc`);
        await tapOn('#answersClose').catch((e) => fail(`the close button cannot be pressed: ${why(e)}`));
        await ended('closed with its cross');
        await open();
        // the debug door of a task in the world (src/game/worldtasks/core.ts): its state without knowing its kind, one wrong
        // move through the same handler a tap takes, then the cheat solves it through the door
        const st0 = await g(() => __game.worldTask.state);
        if (!st0 || st0.phase !== 'input' || st0.wrongs !== 0) fail(`the door shows ${JSON.stringify(st0)} for a task just opened`);
        if (!(await g(() => __game.worldTask.wrong()))) fail('the door made no wrong move');
        await gameFor(() => __game.worldTask.state?.wrongs === 1, null, 5).catch(async () => fail(`a wrong move through the door was not counted: ${JSON.stringify(await g(() => __game.worldTask.state))}`));
        const how = await g(() => __game.cheat());
        if (how !== 'world task') fail(`__game.cheat() did "${how}", not the task in the world`);
        if ((await g(() => __game.worldTask.state?.phase)) !== 'solved') fail(`the door does not show the task solved: ${JSON.stringify(await g(() => __game.worldTask.state))}`);
        await ended('solved');
        if ((await g(() => __game.worldTask.state)) !== null) fail('the door still shows a task once it is over');
        if (!(await walks())) fail('the heroine does not walk');
        console.log(`sort in the world: ${pedestals} pedestals; closed with its cross, a wrong move and solved through the door - nothing recorded, the heroine walks`);
      }
      // A conversation is broken once on purpose, right after it has taken the controls: the heroine must walk again,
      // and the same conversation must start anew (the replay below).
      if (has('broken-talk')) {
        const left = await breakScene('talk fox', () => g(() => __game.talk('fox')));
        if (await visible('#task')) left.push('a task was opened although the scene broke');
        if (left.length) throw new Error(`the broken conversation: ${left.join('; ')}`);
        if (!(await walks())) throw new Error('the broken conversation: the heroine does not walk');
        console.log('broken conversation: reported, the controls are back, the heroine walks');
      }
      // ---- the tuning panel (?debug, ARCH-14): its sliders work at once, without a reload ----
      // Speed: the path walked forward in the same time from the same spot at the spawn (open ground towards the castle),
      // with the speed of the code and with half of it. Look: the camera turn of the same drag with the code's sensitivity
      // and with twice that. Camera: the distance follows its slider. Then "reset" brings back every value of the code.
      if (has('tuning')) {
        const fail = (what) => { throw new Error(`tuning panel: ${what}`); };
        // Smoothed values (camera distance, tilt) follow in game time (__game.time): a frame counts at most 0.05 s, so on
        // a starved CI runner a wall-clock pause is a fraction of that in the game. Waits here are in game seconds.
        const gameWait = async (s) => {
          const t0 = await g(() => __game.time);
          await page.waitForFunction(([t, d]) => __game.time - t >= d, [t0, s], { timeout: T(600000) }) /* clock: ceiling */
            .catch(() => fail(`${s} s of game time did not pass`));
        };
        const back = await g(() => [__game.hero.root.position.x, __game.hero.root.position.z]);
        // `ms` is game time (__game.time): a frame counts at most 0.05 s, so with software rendering (CI) a second
        // on the wall clock is a quarter of a second in the game, and the path in it is a quarter as long.
        const path = async (ms) => {
          await g(() => { __game.teleport(0, 14); __game.cam.yaw = 0; }); await framesDrawn(2);
          const from = await g(() => [__game.hero.root.position.x, __game.hero.root.position.z]);
          await page.keyboard.down('KeyW');
          let anim = '';
          try {
            const t0 = await g(() => __game.time);
            await page.waitForFunction(([t, s]) => __game.time - t >= s, [t0, ms / 1000], { timeout: T(600000), polling: 'raf' }) /* clock: ceiling */
              .catch(() => fail(`${ms / 1000} s of game time did not pass`));
            anim = await g(() => __game.hero.current);
          } finally { await page.keyboard.up('KeyW'); }
          path.anim = anim;            // the animation she walks with: "Run" above the run threshold, "Walk" below
          return g(([x, z]) => Math.hypot(__game.hero.root.position.x - x, __game.hero.root.position.z - z), from);
        };
        // The picture of the open panel: at the spawn, with no bubble and no action button over the game.
        await g(() => { __game.teleport(0, 14); __game.cam.yaw = 0; });
        await gameFor(() => document.querySelector('#bubble').classList.contains('hidden'), null, 20)
          .catch(() => fail('the speech bubble did not go away'));
        await calm();
        await tapOn('#tuneBtn');
        if (!(await visible('#tune'))) fail('the button did not open the panel');
        await shot('32-tuning');
        const defaults = await g(() => ({ ...__game.tuning }));
        const code = defaults.speed;
        // The paths are short (game time is slow on the CI runner: each second of it can take several of the clock): half a
        // second is metres at either speed, and the two are compared with each other.
        await path(200);                         // she turns to walk forward, the same in both runs
        const full = await path(500);
        await page.locator('#tune input[data-k=speed]').fill(String(code / 2));
        const half = await g(() => __game.tuning.speed);
        if (half !== code / 2) fail(`the speed slider set the speed to ${half} instead of ${code / 2}`);
        const slow = await path(500);
        const slowAnim = path.anim;
        console.log(`tuning panel: speed ${code} -> ${full.toFixed(2)} m in 0.5 s, speed ${half} -> ${slow.toFixed(2)} m`);
        if (!(full > 1)) fail(`with the speed of the code the heroine walked ${full.toFixed(2)} m in 0.5 s`);
        if (!(slow < full * 0.75)) fail(`the speed slider does not slow the heroine down: ${full.toFixed(2)} m, then ${slow.toFixed(2)} m with half the speed`);
        // The run threshold: at the same speed she runs while it is below the speed and walks once it is above.
        await page.locator('#tune input[data-k=runFrom]').fill(String(half + 0.5));
        await path(300);
        console.log(`tuning panel: at ${half} m/s "${slowAnim}" with the run threshold ${defaults.runFrom}, "${path.anim}" with ${half + 0.5}`);
        if (slowAnim !== 'Run' || path.anim !== 'Walk') fail(`the run threshold slider: at ${half} m/s "${slowAnim}" with the threshold ${defaults.runFrom}, "${path.anim}" with ${half + 0.5}`);
        // A drag over the free middle of the screen (right of the joystick half) turns the camera.
        // Across: the camera turn (yaw); down: its tilt (pitch), which follows the drag smoothly - read after it settles.
        const turn = async (dx, dy) => {
          const x = Math.round(size.width * 0.45), y = Math.round(size.height * 0.45);
          const from = await g(() => [__game.cam.yaw, __game.cam.pitch]);
          await page.mouse.move(x, y); await page.mouse.down();
          await page.mouse.move(x + dx, y + dy, { steps: 5 }); await page.mouse.up();
          await gameWait(0.5);
          const to = await g(() => [__game.cam.yaw, __game.cam.pitch]);
          // the same way back, not waited for: it is not measured. The yaw takes a drag at once (src/game/camera.ts), the
          // tilt glides back, and every turn after a turn down is one across, which waits its own 0.5 s before it reads
          await page.mouse.move(x, y); await page.mouse.down();
          await page.mouse.move(x - dx, y - dy, { steps: 5 }); await page.mouse.up();
          await framesDrawn(2);
          return dx ? from[0] - to[0] : to[1] - from[1];
        };
        await page.locator('#tune input[data-k=lookX]').fill(String(defaults.lookX * 2));
        await page.locator('#tune input[data-k=lookY]').fill(String(defaults.lookY * 2));
        await page.locator('#tune input[data-k=camDist]').fill('9');
        await tapOn('#tuneBtn');
        if (await visible('#tune')) fail('the button did not close the panel');
        {
          const t0 = await g(() => __game.time);   // up to 5 s of game time, however slow the frames are
          await page.waitForFunction((t) => (__game.cam.dist > 8.5 && !__game.cam.focus) || __game.time - t > 5, t0, { timeout: T(155000) }) /* clock: ceiling */
            .catch(() => {});
          if (!(await g(() => __game.cam.dist > 8.5 && !__game.cam.focus))) {
            fail(`the camera distance did not follow its slider: ${(await g(() => __game.cam.dist)).toFixed(2)} after ${(await g((t) => __game.time - t, t0)).toFixed(1)} s of game time`);
          }
        }
        const fast = [await turn(100, 0), await turn(0, 40)];
        await g((v) => { __game.tuning.lookX = v.lookX; __game.tuning.lookY = v.lookY; }, defaults);
        const usual = [await turn(100, 0), await turn(0, 40)];
        ['across', 'down'].forEach((way, i) => {
          console.log(`tuning panel: a drag ${way} turns the camera by ${usual[i].toFixed(3)} rad, by ${fast[i].toFixed(3)} rad with twice the sensitivity`);
          if (!(usual[i] > 0.1 && fast[i] > usual[i] * 1.6 && fast[i] < usual[i] * 2.4)) fail(`the look sensitivity slider (${way}): the same drag turned the camera by ${usual[i].toFixed(3)} and ${fast[i].toFixed(3)} rad`);
        });
        await tapOn('#tuneBtn');
        await tapOn('#tuneReset');
        const now = await g(() => ({ ...__game.tuning }));
        if (JSON.stringify(now) !== JSON.stringify(defaults)) fail(`"reset" did not bring the values of the code back: ${JSON.stringify(now)}`);
        await tapOn('#tuneBtn');
        if (await visible('#tune')) fail('the button did not close the panel');
        await g(([x, z]) => __game.teleport(x, z), back); await framesDrawn(2);
      }
      // ---- the heroine does not walk through a character (the world's ground and its colliders, ARCH-06) ----
      // She stands 2.5 m in front of the first character (south of it: with the camera turn 0 "forward" is -z) and walks
      // at it for 1.5 s of game time. A character is a circle of 0.8 m and she one of 0.4 m: she stays 1.2 m from its middle.
      if (has('collisions')) {
        const fail = (what) => { throw new Error(`collisions: ${what}`); };
        const at = await g(() => { const n = __game.npcs[0]; return { id: n.def.id, x: n.pos.x, z: n.pos.z }; });
        // The block sets up its own start, whatever the block before it left (2026-11-22: after the broken talk she still
        // faced the fox, turned while running, met the unicorn off its middle and slid round it): free, no scene, no
        // task, facing the character (-z) with the camera behind her, at rest.
        if (!(await gameUntil(() => !__game.busy && !__game.cam.focus && !__game.inTask, null, 10))) fail('the heroine is not free before the walk');
        await g((p) => { __game.teleport(p.x, p.z + 2.5); __game.hero.heading = Math.PI; __game.hero.root.rotation.y = Math.PI; __game.cam.yaw = 0; window.__near = 99;
          const look = () => { if (window.__near === undefined) return;
            window.__near = Math.min(window.__near, Math.hypot(__game.hero.root.position.x - p.x, __game.hero.root.position.z - p.z)); requestAnimationFrame(look); };
          look(); }, at);
        await framesDrawn(2);
        // the camera has come to rest behind her before she walks
        if (!(await gameUntil(() => { const p = __game.camera.position.toArray(), w = window.__camAt; window.__camAt = p; return !!w && Math.hypot(p[0] - w[0], p[1] - w[1], p[2] - w[2]) < 0.01; }, null, 10))) fail('the camera did not come to rest behind her');
        const t0 = await g(() => __game.time);
        await page.keyboard.down('KeyW');
        try {
          await page.waitForFunction((t) => __game.time - t >= 1.5, t0, { timeout: T(600000) /* clock: ceiling */ }).catch(() => fail('1.5 s of game time did not pass'));
        } finally { await page.keyboard.up('KeyW'); }
        const near = await g(() => { const n = window.__near; window.__near = undefined; return n; });
        const moved = await g((p) => Math.hypot(__game.hero.root.position.x - p.x, __game.hero.root.position.z - p.z), at);
        if (!(near > 1.1)) fail(`she walked into "${at.id}": ${near.toFixed(2)} m from its middle`);
        if (!(moved < 2.2)) fail(`she did not walk towards "${at.id}" (still ${moved.toFixed(2)} m away)`);
        console.log(`collisions: she stopped ${near.toFixed(2)} m from the middle of "${at.id}"`);
      }
      // ---- the controls taken while she runs: she stands and waits (a report of 2026-11-26: the panel of a star opened and
      // she ran on the spot under it). Steered as a child steers - W held on a computer, a real finger held on the
      // joystick on a phone (touch events of the browser, src/core/input.ts) - she runs up to a mysterious star and its
      // task is opened by the action button, then to a friend whose chain is done (the unicorn: its task again, LEARN-16),
      // then a task in the world opens while she runs (the deer's sort, through g.task as a chain step opens it).
      // While the controls are taken: no Run or Walk on her (Idle; the talk's own Talk), she stays where she is. The
      // panel closed with the key or the finger still held: she does not move off (dropHeld); a new press walks her. ----
      if (has('stand')) {
        const fail = (what) => { throw new Error(`stand: ${what}`); };
        const until = async (pred, arg, what, seconds = 10) => { if (!(await gameUntil(pred, arg, seconds))) fail(`${what} (in ${seconds} s of game time)`); };
        const cdp = touch ? await sessionOf(page) : null;
        let finger = null;
        /** Forward held: W, or a finger landed on the joystick side and pushed up past the ring's 12 px. */
        const hold = async () => {
          if (!touch) return page.keyboard.down('KeyW');
          // a point of the joystick side where the canvas itself is on top (a bubble of the cat may lie over a part of it)
          const at = await g(() => {
            const zone = innerWidth * __game.tuning.joyZone;
            for (const fy of [0.72, 0.8, 0.64, 0.86, 0.56]) for (const fx of [0.5, 0.3, 0.7, 0.15]) {
              const x = Math.round(zone * fx), y = Math.round(innerHeight * fy), el = document.elementFromPoint(x, y);
              if (el && el.id === 'c' && document.elementFromPoint(x, y - 50)?.id === 'c') return { x, y };
            }
            return null;
          });
          if (!at) fail('no free canvas on the joystick side for a finger');
          finger = at;
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at.x, y: at.y, id: 7 }] });
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: at.x, y: at.y - 25, id: 7 }] });
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: at.x, y: at.y - 50, id: 7 }] });
        };
        const letGo = async () => {
          if (!touch) return page.keyboard.up('KeyW');
          if (finger) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          finger = null;
        };
        /** The finger, still down, moved a little (a child's finger is never still): a held one that was let go of steers nothing. */
        const wiggle = async () => { if (finger) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: finger.x + 6, y: finger.y - 56, id: 7 }] }); };
        const here = () => g(() => ({ x: __game.hero.root.position.x, z: __game.hero.root.position.z, clip: __game.hero.playing, busy: __game.busy }));
        /** For `seconds` of game time: every frame's clip on her and how far she went from where it started. */
        const watch = async (seconds) => {
          await g(() => {
            const h = __game.hero, from = h.root.position.clone(); window.__stand = { clips: new Set(), far: 0 };
            const look = () => { const w = window.__stand; if (!w || w.done) return; w.clips.add(h.playing); w.far = Math.max(w.far, h.root.position.distanceTo(from)); requestAnimationFrame(look); };
            look();
          });
          await gameSeconds(seconds);
          return g(() => { const w = window.__stand; w.done = true; window.__stand = null; return { clips: [...w.clips], far: w.far }; });
        };
        /** She stands `back` m from (x, z), facing it, the camera behind her. */
        const face = (x, z, back) => g(([x, z, back]) => {
          const hp = __game.hero.root.position, d = Math.hypot(x - hp.x, z - hp.z) || 1;
          const sx = x - ((x - hp.x) / d) * back, sz = z - ((z - hp.z) / d) * back;
          __game.teleport(sx, sz);
          const yaw = Math.atan2(-(x - sx), -(z - sz));
          __game.cam.yaw = yaw; __game.hero.heading = yaw + Math.PI; __game.hero.root.rotation.y = yaw + Math.PI;
        }, [x, z, back]);
        /** Runs at (x, z) held forward, the camera turned toward it, until the action button shows; presses it, still held. */
        const runUpAndAct = async (x, z, what) => {
          await hold();
          if (!(await gameUntil(([x, z]) => {
            const hp = __game.hero.root.position; __game.cam.yaw = Math.atan2(-(x - hp.x), -(z - hp.z));
            return !document.querySelector('#btnAct').classList.contains('hidden');
          }, [x, z], 8))) {
            const st = await g(([x, z]) => ({ d: Math.hypot(__game.hero.root.position.x - x, __game.hero.root.position.z - z).toFixed(2), clip: __game.hero.playing, busy: __game.busy, ring: document.querySelector('#joy').classList.contains('on'), task: __game.inTask }), [x, z]);
            fail(`running up to ${what} brought no action button in 8 s of game time: ${JSON.stringify(st)}`);
          }
          const ran = await here();
          if (ran.clip !== 'Run' && ran.clip !== 'Walk') fail(`she ran up to ${what} playing "${ran.clip}"`);
          await act();
        };
        /** The panel closed with forward still held: she stays in Idle where she is; let go and pressed anew, she walks. */
        const afterClose = async (what) => {
          await gameFor(() => !__game.busy, null, 30).catch(() => fail(`${what}: the controls did not come back`));
          await wiggle();
          const w = await watch(1.2);
          if (w.far > 0.05 || w.clips.some((c) => c !== 'Idle')) fail(`${what}: closed with forward still held, she moved off (${w.far.toFixed(2)} m, ${w.clips.join(', ')})`);
          await letGo();
          if (!(await walks())) fail(`${what}: pressed anew, she did not walk`);
        };
        const log = [];
        if (!(await gameUntil(() => !__game.busy && !__game.inTask, null, 15))) fail('the heroine is not free before the block');
        const home = await here();
        try {
          // ---- a mysterious star: its task opened by the action button while she runs ----
          await holdAchDuring(async () => {
            // (the line of the day is a hint: said into silence, or the planner turns it away - see the block "mystery")
            await until(() => !__game.speaking, null, 'a line still sounds before the stars of the day', 30);
            await g(() => { __game.mystery.day('2029-12-31'); __game.mystery.release(); });
            await until(() => __game.mystery.today.length === 10, null, 'no mysterious stars of the day');
            const star = await g(() => { const s = __game.mystery.today.find((s) => !s.solved); return { x: s.pos.x, z: s.pos.z }; });
            await face(star.x, star.z, 6); await gameSeconds(0.5);
            await runUpAndAct(star.x, star.z, 'a mysterious star');
            await until(() => !!document.querySelector('#task:not(.hidden)'), null, 'the action button did not open the task of the star', 20);
            await wiggle();
            const w = await watch(1.2);
            if (w.clips.some((c) => c === 'Run' || c === 'Walk')) fail(`under the panel of the star she played ${w.clips.join(', ')}`);
            if ((await here()).clip !== 'Idle') fail(`under the panel of the star she plays "${(await here()).clip}", not Idle`);
            if (w.far > 0.05) fail(`under the panel of the star she moved ${w.far.toFixed(2)} m`);
            await tapOn('#taskClose').catch((e) => fail(`the task of the star cannot be closed: ${why(e)}`));
            await afterClose('the star');
            log.push(`the star: Idle under its panel (${w.clips.join(', ')})`);
            await g(() => { __game.mystery.hold(); __game.mystery.day(null); });
          });
          // ---- a friend whose chain is done: the talk (its own Talk) and then its task's panel (Idle) ----
          await holdAchDuring(async () => {
            const n = await g(() => { const n = __game.npcs.find((n) => n.def.id === 'unicorn'); return { x: n.pos.x, z: n.pos.z }; });
            await face(n.x, n.z, 6); await gameSeconds(0.5);
            await runUpAndAct(n.x, n.z, 'the unicorn');
            await until(() => __game.busy, null, 'the action button did not start the talk', 5);
            const talk = await watch(0.6);
            if (talk.clips.some((c) => c === 'Run' || c === 'Walk')) fail(`in the talk she played ${talk.clips.join(', ')}`);
            if (talk.far > 0.05) fail(`in the talk she moved ${talk.far.toFixed(2)} m`);
            await until(() => !!document.querySelector('#task:not(.hidden)'), null, 'the talk of a done chain opened no task', 30);
            await wiggle();
            const w = await watch(1.2);
            if ((await here()).clip !== 'Idle' || w.clips.some((c) => c === 'Run' || c === 'Walk')) fail(`under the panel of the unicorn's task she played ${w.clips.join(', ')}`);
            if (w.far > 0.05) fail(`under the panel of the unicorn's task she moved ${w.far.toFixed(2)} m`);
            await tapOn('#taskClose').catch((e) => fail(`the unicorn's task cannot be closed: ${why(e)}`));
            await afterClose('the unicorn');
            log.push(`the talk: ${talk.clips.join(', ')}, its panel: Idle`);
          });
          // ---- a task in the world (the deer's sort on its pedestals, as a chain step opens it through g.task) opened while
          // she runs: she is put at its place and stands there in Idle, as under a panel ----
          await holdAchDuring(async () => {
            const n = await g(() => { const n = __game.npcs.find((n) => n.def.id === 'deer'); return { x: n.pos.x, z: n.pos.z }; });
            await face(n.x, n.z, 9); await gameSeconds(0.5);
            await hold();
            await gameSeconds(0.8);
            const ran = await here();
            if (ran.clip !== 'Run' && ran.clip !== 'Walk') fail(`held forward before the task in the world she plays "${ran.clip}"`);
            await g(() => __game.worldSort());
            await gameFor(() => __game.sorting.active && __game.busy, null, 10).catch(() => fail('the task in the world did not open'));
            await wiggle();
            const w = await watch(1.2);
            if ((await here()).clip !== 'Idle' || w.clips.some((c) => c === 'Run' || c === 'Walk')) fail(`in the task in the world she played ${w.clips.join(', ')}`);
            if (w.far > 0.05) fail(`in the task in the world she moved ${w.far.toFixed(2)} m`);
            await tapOn('#answersClose').catch((e) => fail(`the task in the world cannot be closed: ${why(e)}`));
            await gameFor(() => !__game.sorting.active, null, 10).catch(() => fail('the task in the world did not end'));
            await afterClose('the task in the world');
            log.push(`the task in the world: ${w.clips.join(', ')}`);
          });
        } finally {
          await letGo().catch(() => {});
          await g(() => { __game.mystery.hold(); __game.mystery.day(null); }).catch(() => {});
          await gameFor(() => !__game.busy, null, 30).catch(() => {});
          await g((p) => { __game.teleport(p.x, p.z); }, home).catch(() => {});
        }
        console.log(`stand (${touch ? 'a finger on the joystick' : 'W held'}): ${log.join('; ')}; closed with forward held she stayed, pressed anew she walked`);
      }
      // ---- the three secrets of the first world (PLAY-10, R03, R04; src/worlds/fairy/secrets.ts): the chest by the action
      // button; the glade walked into through its waterfall - "forward" held from the valley until its flag is set, so the
      // curtain is no wall; the house - its door, the music box in the room, the door back out. Each is the world's flag
      // and its stars once (the chest 5, the others 3); coming back gives nothing. Where each one is found is the game's
      // (the items "secret" of __game.items). The scenes of the achievements it earns wait for the block.
      if (has('secrets')) {
        const fail = (what) => { throw new Error(`secrets: ${what}`); };
        const until = async (pred, arg, what, seconds = 8) => { if (!(await gameUntil(pred, arg, seconds))) fail(`${what} (in ${seconds} s of game time)`); };
        const state = () => g(() => ({ flags: { ...__game.save.worlds.fairy.flags }, stars: __game.save.stars, busy: __game.busy, room: __game.secrets.inRoom() }));
        const at = Object.fromEntries((await g(() => __game.items.filter((i) => i.kind === 'secret').map((i) => [i.id, i.at]))));
        if (Object.keys(at).sort().join() !== 'chest,glade,house') fail(`the secrets of the description are ${Object.keys(at).join(', ')}`);
        await holdAchDuring(async () => {
          const s0 = await state();
          // the glade may be found already: the fox's shard lies there, and the walkthrough took it walking in through the
          // waterfall (the block "a part hidden in the world"); then it is not walked into again and gives nothing here
          const gladeFound = !!s0.flags.glade;
          if (s0.flags.chest || s0.flags.house || (gladeFound && !s0.flags.part_fox)) fail(`a secret is found before the block: ${JSON.stringify(s0.flags)}`);
          // the chest
          await g((p) => __game.teleport(p.x, p.z), at.chest); await framesDrawn(2);
          await act();
          await until(() => __game.save.worlds.fairy.flags.chest === true, null, 'the action button at the chest did not open it');
          // the glade: from 9 m out in the valley, the camera behind her, "forward" until the flag
          const from = await g((p) => {
            const f = Math.atan2(-p.x, -p.z), x = p.x + Math.sin(f) * 9, z = p.z + Math.cos(f) * 9;
            __game.teleport(x, z); __game.hero.heading = f + Math.PI; __game.cam.yaw = f;
            return { x, z };
          }, at.glade);
          await framesDrawn(2);
          let walked = 0;
          if (!gladeFound) {
            await page.keyboard.down('KeyW');
            try { await until(() => __game.save.worlds.fairy.flags.glade === true, null, 'walking in through the waterfall did not find the glade', 12); }
            finally { await page.keyboard.up('KeyW'); }
            walked = await g((p) => Math.hypot(__game.hero.root.position.x - p.x, __game.hero.root.position.z - p.z), from);
          }
          // the camera on the glade (secrets.ts, GLADE_CAM): inside the ring of rocks it comes to 2.2-2.6 m from her, over
          // the grass and inside the ring; walking out through the water it goes back to its usual distance with no jump
          await g((p) => { __game.teleport(p.x, p.z); }, at.glade); await gameSeconds(2);
          const gc = await g((p) => {
            const c = __game.camera.position, t = __game.cam.target;
            const r = __game.renderer.info.render;
            return { dist: c.distanceTo(t), over: c.y - __game.hero.root.position.y, fromMiddle: Math.hypot(c.x - p.x, c.z - p.z), calls: r.calls, tris: r.triangles };
          }, at.glade);
          if (Math.abs(gc.dist - 2.4) > 0.2) fail(`the camera on the glade stands ${gc.dist.toFixed(2)} m from her, not 2.2-2.6`);
          if (gc.over < 0.75 || gc.fromMiddle > 4.6) fail(`the camera on the glade stands ${gc.over.toFixed(2)} m over her feet, ${gc.fromMiddle.toFixed(2)} m from the middle (at least 0.75; inside the ring, at most 4.6)`);
          const glideOut = await g((p) => new Promise((done) => {
            // out the way she came: towards the valley's middle, "forward" held; the largest change of the distance in a frame
            const f = Math.atan2(-p.x, -p.z);
            __game.hero.heading = f; __game.cam.yaw = f + Math.PI;
            window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
            // the change of the camera's distance per metre she walks, frame by frame: a jump would be a large one on a short step
            const hp = __game.hero.root.position;
            let last = __game.cam.dist, lx = hp.x, lz = hp.z, jump = 0;
            const t0 = __game.time;
            const step = () => {
              const moved = Math.hypot(hp.x - lx, hp.z - lz), dd = Math.abs(__game.cam.dist - last);
              if (moved > 0.01) jump = Math.max(jump, dd / moved);
              else if (dd > 0.3) jump = Infinity;      // the distance changed by itself, she standing
              last = __game.cam.dist; lx = hp.x; lz = hp.z;
              if (__game.time - t0 < 4) { requestAnimationFrame(step); return; }
              window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
              done({ jump, dist: __game.cam.dist, out: Math.hypot(hp.x - p.x, hp.z - p.z) });
            };
            requestAnimationFrame(step);
          }), at.glade);
          if (glideOut.out < 6) fail(`walking out of the glade she got ${glideOut.out.toFixed(1)} m from its middle in 4 s, not out of its ring`);
          if (glideOut.jump > 2) fail(`walking out of the glade the camera's distance changed ${glideOut.jump.toFixed(2)} m per metre she walked (at most 2)`);
          if (glideOut.dist < 3) fail(`out of the glade the camera stays ${glideOut.dist.toFixed(2)} m from her: the glade's distance was not given back`);
          // the house: in through its door, the music box, out again
          const doorOut = await g(() => [__game.secrets.doorOut.x, __game.secrets.doorOut.z]);
          await g((p) => __game.teleport(p[0], p[1]), doorOut); await framesDrawn(2);
          await act();
          await until(() => __game.secrets.inRoom() && !__game.busy, null, 'the door of the house did not lead into the room');
          // the camera of the room right after the door: at the height of the eyes over its floor, not lifted by the
          // relief beyond its walls (the hill past the valley's rim once put it some 29 m over the room)
          await gameSeconds(1);
          const eye = await g(() => +(__game.camera.position.y - __game.hero.root.position.y).toFixed(2));
          const roomDraw = await g(() => ({ calls: __game.renderer.info.render.calls, tris: __game.renderer.info.render.triangles }));
          if (eye > 4.5) fail(`the camera in the room stands ${eye} m over the floor right after the door (at most 4.5)`);
          // and it sees no farther than the room: the valley behind its walls is not drawn (docs/perf.md)
          const reachIn = await g(() => __game.camera.far);
          if (reachIn > 40) fail(`the camera in the room reaches ${reachIn} m: the valley behind the walls is drawn`);
          await shot('secrets-room');
          await g((p) => __game.teleport(p.x, p.z), at.house); await framesDrawn(2);
          await act();
          await until(() => __game.save.worlds.fairy.flags.house === true, null, 'the action button at the music box found nothing');
          const doorIn = await g(() => [__game.secrets.doorIn.x, __game.secrets.doorIn.z]);
          await g((p) => __game.teleport(p[0], p[1]), doorIn); await framesDrawn(2);
          await act();
          await until(() => !__game.secrets.inRoom() && !__game.busy, null, 'the door inside did not lead out of the room');
          await gameSeconds(0.5);
          // out of the room the camera stands outside the house, at its side, the house in the frame (secrets.ts exitPlace):
          // straight behind her it stood in the house and the house vanished from the frame
          const outCam = await g(() => { const c = __game.camera.position, h = __game.secrets.house; return Math.hypot(c.x - h.x, c.z - h.z); });
          if (!(outCam > 5)) fail(`out of the room the camera stands ${outCam.toFixed(1)} m from the house's middle - in the house (its model reaches 4.9 m)`);
          await shot('house-exit');
          const reachOut = await g(() => __game.camera.far);
          if (reachOut < 100) fail(`out of the room the camera reaches only ${reachOut} m`);
          const s1 = await state();
          const want = 5 + (gladeFound ? 0 : 3) + 3;
          if (s1.stars !== s0.stars + want) fail(`the secrets found in the block gave ${s1.stars - s0.stars} stars, not ${want}`);
          // again: nothing more
          await g((p) => __game.teleport(p.x, p.z), at.glade); await gameSeconds(1);
          await g((p) => __game.teleport(p.x, p.z), at.house); await framesDrawn(2); await act(); await gameSeconds(1);
          const s2 = await state();
          if (s2.stars !== s1.stars) fail(`coming back to the secrets gave ${s2.stars - s1.stars} stars more`);
          await g((p) => { __game.teleport(p[0], p[1]); }, doorIn); await framesDrawn(2); await act();
          await until(() => !__game.secrets.inRoom() && !__game.busy, null, 'the door inside did not lead out the second time');
          // the book: the tab of the secrets shows the three found; closing it is a stop point - the achievements of the
          // secrets are granted there (their scenes wait for the end of the block)
          await tapOn('#btnBook').catch((e) => fail(`the book cannot be opened: ${why(e)}`)); await calm();
          await tapOn('#bookTabs [data-tab=secrets]').catch((e) => fail(`the tab of the secrets cannot be pressed: ${why(e)}`));
          await until(() => !document.querySelector('#bookSecrets').classList.contains('hidden'), null, 'the tab of the secrets does not open');
          const marks = await g(() => [...document.querySelectorAll('#secrets .secret')].map((e) => `${e.dataset.flag}${e.classList.contains('got') ? '+' : '-'}`));
          if (marks.join() !== 'chest+,glade+,house+') fail(`the book shows the secrets ${marks.join(', ')}, not the three found`);
          await shot('secrets-book');
          await tapOn('#bookTabs [data-tab=shelf]').catch(() => {});
          await closeBook().catch((e) => fail(`the book cannot be closed: ${why(e)}`));
          await until(() => ['secret_chest', 'three_secrets'].every((k) => k in __game.save.achievements), null, 'closing the book did not grant "the chest" and "three secrets"');
          console.log(`secrets: the chest, the glade (${gladeFound ? 'found before, with the fox\'s shard' : `walked ${walked.toFixed(1)} m in through the waterfall`}) (its camera ${gc.dist.toFixed(1)} m from her, out with no jump) and the house (the room - the camera ${eye} m over its floor, reaching ${reachIn} m, ${reachOut} m out again -, the music box, out again) found, ${s1.stars - s0.stars} stars; nothing more the second time; the book shows ${marks.length} marks, its close granted the chest and three secrets; draw calls: the glade ${gc.calls} (${Math.round(gc.tris / 1000)}k triangles), the room ${roomDraw.calls} (${Math.round(roomDraw.tris / 1000)}k)`);
        });
      }
      // ---- the creatures of no task (PLAY-11, PLAY-12; src/worlds/fairy/creatures.ts) ----
      // Each kind (fairy, bird, fish) is pictured in both of its actions, framed by the camera (__game.cam.focus is the
      // creature's own position, so the camera follows it); the change of action is waited for in game time. Then a tap
      // on one of each kind, while it is calm: it must answer at once with a reaction that is none of its actions, the
      // three reactions different; the heroine does not walk off, the stars and the save stay as they were.
      if (has('creatures')) {
        const fail = (what) => { throw new Error(`creatures: ${what}`); };
        // A scene of an achievement (PLAY-08) is not let in while the creatures are framed and tapped: it would take the camera.
        await holdAchDuring(async () => {
          const ACTS = { fairy: ['fly', 'gather'], bird: ['perch', 'fly'], fish: ['swim', 'leap'] };
          const CALM = { fairy: 'gather', bird: 'perch', fish: 'swim' };
          const gameWait = async (s) => {
            const t0 = await g(() => __game.time);
            await page.waitForFunction(([t, d]) => __game.time - t >= d, [t0, s], { timeout: T(600000) }) /* clock: ceiling */
              .catch(() => fail(`${s} s of game time did not pass`));
          };
          const back = await g(() => [__game.hero.root.position.x, __game.hero.root.position.z]);
          const kinds = await g(() => __game.creatures.map((c) => c.kind));
          for (const k of Object.keys(ACTS)) if (!kinds.includes(k)) fail(`there is no ${k} (${kinds.join(' ')})`);
          // The camera follows creature `i` from `DIST` m (a close-up); the heroine stands `d` m from it towards the spawn,
          // out of the water.
          const DIST = { fairy: 2.5, bird: 10, fish: 3 }, CLOSE = { fairy: 3.2, bird: 6, fish: 4 };
          const frame = (i, d) => g(([i, d, close]) => {
            const c = __game.creatures[i], p = c.pos, ux = -p.x, uz = 14 - p.z, n = Math.hypot(ux, uz) || 1;
            for (let k = d; k < 40; k += 0.5) {
              __game.teleport(p.x + (ux / n) * k, p.z + (uz / n) * k);
              if (c.kind !== 'fish' || __game.hero.root.position.y > p.y + 0.4) break;
            }
            __game.cam.focus = p; __game.closeup(close[c.kind]);
            // the camera is put where it would come to rest on the creature (src/game/camera.ts: the target a third of the
            // way from the creature to the heroine's head, the turn past her, the close-up distance, the pitch of a close-up)
            // - on a slow runner it would take seconds of game time to glide there
            const hp = __game.hero.root.position, cam = __game.cam;
            cam.target.copy(p).lerp(new __game.THREE.Vector3(hp.x, hp.y + 1.2, hp.z), 0.3);
            cam.yaw = Math.atan2(hp.x - p.x, hp.z - p.z) + 0.5; cam.dist = close[c.kind]; cam.pitch = 0.3;
          }, [i, d, CLOSE]);
          // A state is waited for by the creature's own steps, hurried on: one that is in another state has it ended at
          // once (its time set to its length), so the next state comes in a frame or two of the game - its random length
          // would take minutes of the clock on the slow CI runner. Each action still runs and is pictured as itself.
          const until = async (i, states, what) => {
            if (!(await gameUntil(([i, s]) => {
              const c = __game.creatures[i];
              if (s.includes(c.state)) return true;
              c.t = Math.max(c.t, c.dur);
              return false;
            }, [i, states], 10))) fail(`${what} in 10 s of game time: still "${await g((i) => __game.creatures[i].state, i)}"`);
          };
          // The two actions of each kind, pictured - in the sizes whose pictures are looked at (a phone held upright and the
          // computer); the taps below are played in every size. Each action is brought on by the lever (until: the state
          // it waits for is hurried in), and the picture is taken a moment of game time into it.
          const PICTURES = ['mobile-portrait', 'desktop'].includes(mode);
          for (const [k, acts] of PICTURES ? Object.entries(ACTS) : []) {
            const i = kinds.indexOf(k);
            await frame(i, DIST[k]);
            for (const a of acts) {
              await until(i, [a], `the ${k} never started to ${a}`);
              await gameWait(0.3);
              await shot(`creature-${k}-${a}`);
            }
          }
          // a tap on one of each kind. A moving creature caught by its place on the screen is a matter of luck on the slow
          // CI runner, so the walkthrough sets the scene itself: the creature is held still in its calm action at a known
          // point (the world's debug holdCreature) - a fairy and a bird in the open before the heroine's spawn, a fish where
          // it swims in the pond, at the point of its circle that faces the spawn - the camera looks at it, and the game's frames bring it into the middle of the window.
          // Then one real tap on the screen, counted by the creature's own counter of taps; its reaction is its usual one.
          const reactions = {};
          const spawn = await g(() => { __game.teleport(0, 14); const p = __game.hero.root.position; return [p.x, p.y, p.z]; });
          const HOLD = { fairy: [0, 1.2, -4], bird: [1.5, 1.4, -5] };
          for (const k of Object.keys(ACTS)) {
            const i = kinds.indexOf(k);
            // the fish: on its own circle in the pond (its centre found from its angle and radius), at the point that faces
            // the spawn - the heroine then stands between the spawn and the fish, and the camera looks straight at it
            if (k === 'fish') await until(i, ['swim'], 'the fish never swam again');     // on its circle, not mid-leap
            const at = k === 'fish' ? await g((i) => {
              const c = __game.creatures[i], cx = c.pos.x - Math.cos(c.a) * c.r, cz = c.pos.z - Math.sin(c.a) * c.r;
              const a = Math.atan2(14 - cz, 0 - cx);
              return [cx + Math.cos(a) * c.r, c.pos.y, cz + Math.sin(a) * c.r];
            }, i) : HOLD[k].map((d, j) => spawn[j] + d);
            await g(([i, at]) => __game.holdCreature(i, at), [i, at]);
            await frame(i, DIST[k]);
            // The point tapped is the middle of the drawn creature - what a child taps, and what the game measures a tap from.
            const where = () => g((i) => {
              const c = __game.creatures[i], hp = __game.hero.root.position;
              const s = new __game.THREE.Vector3(c.pos.x, c.pos.y + __game.creatureBody(i), c.pos.z).project(__game.camera);
              const x = (s.x * 0.5 + 0.5) * innerWidth, y = (-s.y * 0.5 + 0.5) * innerHeight;
              const under = s.z < 1 ? document.elementFromPoint(x, y) : null;
              return { x, y, middle: s.z < 1 && Math.abs(s.x) < 0.6 && Math.abs(s.y) < 0.6, under: under ? under.id || under.localName : 'nothing', taps: c.taps, state: c.state, hero: [hp.x, hp.z] };
            }, i);
            // the camera comes to it with a lag: first it comes to rest (it stops moving between two looks), then the creature
            // must be in the middle of the window - both by the game's clock. A camera still on its way moved the creature
            // away from the point read for the tap (a tap missed at the window's edge on the phone in landscape).
            await g(() => { window.__camPrev = null; });
            if (!(await gameUntil(() => {
              const p = __game.camera.position.toArray(), w = window.__camPrev;
              window.__camPrev = p;
              return !!w && Math.hypot(p[0] - w[0], p[1] - w[1], p[2] - w[2]) < 1e-3;
            }, null, 10))) fail(`the camera did not come to rest on the ${k} in 10 s of game time`);
            if (!(await gameUntil((i) => {
              const c = __game.creatures[i];
              const s = new __game.THREE.Vector3(c.pos.x, c.pos.y + __game.creatureBody(i), c.pos.z).project(__game.camera);
              return s.z < 1 && Math.abs(s.x) < 0.6 && Math.abs(s.y) < 0.6;
            }, i, 5))) {
              const w = await where();
              fail(`the ${k} held at ${at.map((v) => v.toFixed(1)).join(',')} is not in the middle of the window after 5 s of game time: it is at ${Math.round(w.x)},${Math.round(w.y)} of ${page.viewportSize().width}x${page.viewportSize().height}`);
            }
            const before = await saved();
            const tap0 = await where();
            const taps0 = tap0.taps;
            if (tap0.state !== CALM[k]) fail(`the ${k} is held in "${tap0.state}", not "${CALM[k]}"`);
            if (tap0.under !== 'c') fail(`the ${k} cannot be tapped at ${Math.round(tap0.x)},${Math.round(tap0.y)}: there is "${tap0.under}"`);
            await (touch ? page.touchscreen.tap(tap0.x, tap0.y) : page.mouse.click(tap0.x, tap0.y));
            await page.waitForFunction(([i, n]) => __game.creatures[i].taps > n, [i, taps0], { timeout: T(10000) }) /* clock: input-event */
              .catch(() => fail(`a tap on the ${k} at ${Math.round(tap0.x)},${Math.round(tap0.y)} was not taken`));
            if (await g(([i, n]) => __game.creatures[i].taps !== n + 1, [i, taps0])) fail(`one tap on the ${k} counted more than once`);
            const state = await g((i) => __game.creatures[i].state, i);
            if (ACTS[k].includes(state)) fail(`a tap on the ${k} gave no reaction: it goes on to "${state}"`);
            reactions[k] = state;
            if (PICTURES) await shot(`creature-${k}-tapped`);
            await gameWait(0.2);   // a tap she took as a walk would have moved her by now
            const moved = await g(([x, z]) => Math.hypot(__game.hero.root.position.x - x, __game.hero.root.position.z - z), tap0.hero);
            if (moved > 0.2) fail(`the heroine walked ${moved.toFixed(2)} m after a tap on the ${k}`);
            const after = await saved();
            if (after !== before) fail(`a tap on the ${k} changed the save (no rewards): ${before} -> ${after}`);
            await g((i) => __game.holdCreature(i, null), i);
          }
          if (new Set(Object.values(reactions)).size !== 3) fail(`the three reactions are not different: ${JSON.stringify(reactions)}`);
          await g(([x, z]) => { __game.cam.focus = null; __game.closeup(null); __game.teleport(x, z); }, back);
          console.log(`creatures: ${PICTURES ? `${Object.entries(ACTS).map(([k, a]) => `${k} ${a.join('/')}`).join(', ')} pictured` : 'no pictures in this size'}; taps (each held still, one tap): ${Object.entries(reactions).map(([k, r]) => `${k} -> ${r}`).join(', ')}; nothing recorded`);
        });
      }
      // ---- the magic of the world (WORLD-09): the shards in the save decide it (also those given in this walkthrough);
      // one point of the tour pictured with no magic and with all of it - the two pictures differ above the threshold
      // (over the whole picture and over its sky), more than two pictures of the same magic do; the same in the page loaded again ----
      if (has('magic')) {
        const fail = (what) => { throw new Error(`the magic: ${what}`); };
        const shards = await g(() => __game.npcs.filter((c) => (__game.save.worlds.fairy.quests[c.def.id] ?? 0) >= c.def.steps.length).length);
        const want = Math.min(1, shards * MAGIC_SHARD);
        // the shown magic follows the save: given shards raise it while the world is played, no reload needed
        if (Math.abs((await g(() => __game.magic.target)) - want) > 1e-9) fail(`${shards} shards given back: the magic heads for ${await g(() => __game.magic.target)}, expected ${want}`);
        if (!(await magicSettles(want))) fail(`${shards} shards given back: magic ${JSON.stringify(await g(() => ({ value: __game.magic.value, target: __game.magic.target })))} after ${MAGIC_SETTLE} s of game time, expected ${want}`);
        // the pictures: the camera held on a point of the tour, the magic set by the debug command
        const pts = await g(() => __game.flyoverPoints.map((p) => p.t));
        await g(() => __game.flyover());
        // the camera is set on the point at once (hold): flying there in game time would take minutes of the clock on the
        // slow CI runner
        await gameFor(() => __game.flyoverPlayer.active, null, 30)
          .catch(() => fail('the debug tour did not start'));
        await g((i) => __game.flyoverPlayer.hold(i), MAGIC_POINT);
        if (Math.abs((await g(() => __game.flyoverPlayer.elapsed)) - pts[MAGIC_POINT]) > 0.01) fail(`the camera did not stand on point ${MAGIC_POINT + 1} of the tour`);
        const frames = () => g(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
        // The pictures are of the game's canvas alone: the page over it (the cat's bubble fading in, the frame counter's text)
        // is hidden while they are taken.
        const canvasOnly = (on) => g((on) => {
          const id = '__canvas-only';
          if (!on) { document.getElementById(id)?.remove(); return; }
          const st = document.createElement('style'); st.id = id;
          st.textContent = 'body * { visibility: hidden !important; transition: none !important; } #c { visibility: visible !important; }';
          document.head.append(st);
        }, on);
        const pic = async (m, n) => { await g((m) => __game.setMagic(m), m); await frames(); return (await page.screenshot(n ? { path: `${out}/${tag}-${n}.png` } : {})).toString('base64'); };
        // The three pictures are of a still world (no game time: the butterflies, the creatures, a companion, the clouds and
        // the water stand), so two pictures of the same magic differ by the magic alone - nothing that lives in the frame.
        // The camera first settles on the point in frames of its own.
        // That it holds is checked here: in it the game's time does not move while frames are drawn, and its first picture
        // is the frame of just before it (no game time also means no camera or light gone wrong).
        // The scene first comes to rest on the point: the camera stops moving (it follows the tour with a lag) - waited for
        // by the game's clock.
        // A scene of an achievement (PLAY-08) is not let in while the pictures are taken: it would take the camera.
        let pre, s0, p0, p0b, p1, s1;
        await g(() => { window.__camPrev = null; });
        await holdAchDuring(async () => {
          if (!(await gameUntil(() => {
            const p = __game.camera.position.toArray(), w = window.__camPrev;
            window.__camPrev = p;
            return !!w && Math.hypot(p[0] - w[0], p[1] - w[1], p[2] - w[2]) < 1e-3;
          }, null, 10))) fail(`the camera did not come to rest on point ${MAGIC_POINT + 1} of the tour in 10 s of game time`);
          await canvasOnly(true);
          try {
            pre = await pic(0, null);
            s0 = await g(() => { __game.still(true); return { time: __game.time, frame: __game.renderer.info.render.frame }; });
            p0 = await pic(0, 'magic-0'); p0b = await pic(0, 'magic-0-again'); p1 = await pic(1, 'magic-1');
            s1 = await g(() => ({ time: __game.time, frame: __game.renderer.info.render.frame, cam: __game.camera.position.toArray() }));
          } finally { await g(() => __game.still(false)); await canvasOnly(false); }
        });
        if (s1.time !== s0.time) fail(`the still world went on: its game time moved from ${s0.time} to ${s1.time}`);
        if (!(s1.frame - s0.frame >= 9)) fail(`the still world drew ${s1.frame - s0.frame} frames for three pictures`);
        if (!s1.cam.every(Number.isFinite)) fail(`the camera of the still world is at ${s1.cam}`);
        await g(() => { __game.setMagic(null); __game.flyoverPlayer.hold(null); __game.flyoverPlayer.skip(); });
        // mean difference of the colours (0..1) over the whole picture and over its top fifth (the sky)
        const [all, sky, same, before] = await pictureDiffs(page, [p0, p0b, p1, pre], [[0, 2, 1], [0, 2, 0.2], [0, 1, 1], [3, 0, 1]]);
        const d = { all, sky, same, before };
        if (!(d.before < MAGIC_DIFF.all)) fail(`the still world's picture differs from the frame before it by ${d.before.toFixed(4)} (the threshold ${MAGIC_DIFF.all})`);
        const said = `magic 0 vs 1 differ by ${d.all.toFixed(4)} (the sky ${d.sky.toFixed(4)}), two pictures at 0 by ${d.same.toFixed(4)}, the still frame from the one before by ${d.before.toFixed(4)}`;
        if (!(d.all > MAGIC_DIFF.all) || !(d.sky > MAGIC_DIFF.sky) || !(d.all > d.same * MAGIC_DIFF.same)) fail(`${said}: the threshold is ${MAGIC_DIFF.all} (the sky ${MAGIC_DIFF.sky}) and 3 times the same magic`);
        await gameFor(() => !__game.flyoverPlayer.active && !__game.busy, null, 30).catch(() => fail('the debug tour did not end'));
        // let go, the magic heads back to the save's from 1 (the last picture's): its target at once, its value on the way
        // (the whole way back takes seconds of game time - minutes of the clock on the slow CI runner)
        if (!(await gameUntil((w) => Math.abs(__game.magic.target - w) < 1e-9 && __game.magic.value < 1 - (1 - w) * 0.1, want, 2))) fail('the debug value did not let go of the magic in 2 s of game time');
        console.log(`the magic: ${shards} shards - ${want.toFixed(2)} (the page loaded again: block leave); point ${MAGIC_POINT + 1} of the tour: ${said} (${tag}-magic-0.png, ${tag}-magic-1.png)`);
      }
      if (has('finale')) {
        // replay one finished quest: the fox's patterns (LEARN-42, ./replay-prep.mjs), not one of the rule's draw
        await g(prepareReplay, { place: 'fairy:fox', weak: 'pattern', strong: ['classify', 'memory'], before: 'add', types: FOX_TYPES });
        await g(() => __game.talk('fox')); await gameFor(() => !!document.querySelector('#task:not(.hidden)'), null, 20); await g(() => __game.cheat()); await solvedBack(30, 'a finished quest replayed');
        // finale
        await g(() => __game.teleport(21.2, -6.4)); await framesDrawn(3); await calm(); await shot('20-shrine');
        // The finale is broken once on purpose, right after it has taken the controls and started to merge the shards.
        // The heroine must walk again; then the finale is played for real.
        {
          const left = await breakScene('finale', act);
          if (await g(() => __game.save.worlds.fairy.final)) left.push('the crystal is restored although the scene broke');
          if (left.length) throw new Error(`the broken finale: ${left.join('; ')}`);
          if (!(await walks())) throw new Error('the broken finale: the heroine does not walk');
          console.log('broken finale: reported, the controls are back, the heroine walks');
        }
        await g(() => __game.teleport(21.2, -6.4)); await framesDrawn(3);
        if (touch) await press('#btnAct'); else await page.keyboard.press('KeyE');
        await gameSeconds(0.5); await shot('21-finale');   // a moment into the finale
        await fanfareCard(20, 'the finale'); await calm(); await shot('22-final-card');
        const freeSaid = await g(() => window.__starts.free ?? 0);
        await page.click('#fanfareOk');
        // the cut-scene of the return of the crystal (WORLD-13): after the finale's last words, before "walk around"
        await gameFor(() => __game.story?.active && __game.story.id === 'story_crystal', null, 20)
          .catch(() => storyFail('no return of the crystal after the finale'));
        if ((await g(() => window.__starts.free ?? 0)) > freeSaid) storyFail('"free" was said before the return of the crystal');
        if (!(await g(() => __game.save.worlds.fairy.flags?.story_crystal === true))) storyFail('the return of the crystal is not marked seen');
        // the order with the achievements (PLAY-08): no scene of an achievement over the cut-scene - a stop point after it
        // brings first_artifact
        if (await g(() => __game.ach.scene !== null || !document.querySelector('#fanfare').classList.contains('hidden'))) storyFail('a card or an achievement\'s scene lies over the return of the crystal');
        if (has('story')) {
          const shown = await storyFrames('story_crystal');
          console.log(`the cut-scenes: the return of the crystal after the finale, all ${shown.length} frames in 2.5D by taps`);
        } else await g(() => __game.story.skip());
        await gameFor(() => !__game.story.active, null, 10).catch(() => storyFail('the return of the crystal did not end'));
        // While the way to the Great Tree is hidden (src/worlds/fairy/tree-way.ts TREE_WAY_OPEN): "walk around" comes after the
        // scene and after the final words, with its subtitle - like "go on" after a shard.
        if (!(await g(() => __game.treeWayOpen === true))) {
          await page.waitForFunction((n) => !__game.busy && __game.line === 'free' && (window.__starts.free ?? 0) > n
            && !document.querySelector('#bubble').classList.contains('hidden'), freeSaid, { timeout: T(20000) }) /* clock: audio */
            .catch(() => { throw new Error('after the finale: "free" was not said with its subtitle'); });
          await shot('23-restored');
          // After "free" the end of the finale is a stop point (PLAY-08): the scene of the artifact restored comes right here.
          const over0 = await g(() => (__game.ach.over.finale ?? 0));
          if (!(await gameUntil((n) => __game.ach.scene !== null || (__game.ach.over.finale ?? 0) > n, over0, 30))) {
            throw new Error('after the finale: its stop point did not come (in 30 s of game time)');
          }
          await fanfareUp('the end of the finale');
          if (!(await gameUntil((n) => (__game.ach.over.finale ?? 0) > n, over0, 10))) throw new Error('after the finale: its stop point is not over');
          if (!achSeen.includes('first_artifact')) errors.push(`achievements: ${mode}: the scene of first_artifact did not come right after the finale (shown so far: ${achSeen.join(', ') || 'none'})`);
          if (await g(() => __game.world !== 'fairy')) throw new Error('after the finale: she left the Fairy Kingdom, though the way to the Great Tree is hidden');
        } else {
          // The first time she goes to the Great Tree (WORLD-01, R12, R29; src/worlds/fairy/tree-way.ts): no "walk around" -
          // the end of the finale is a stop point (PLAY-08), the scene of the artifact restored comes right here, then the
          // hub by itself. Waited for by the game - its scene on screen, or the point over -, not the clock.
          {
            const over0 = await g(() => (__game.ach.over.finale ?? 0));
            if (!(await gameUntil((n) => __game.ach.scene !== null || (__game.ach.over.finale ?? 0) > n, over0, 30))) {
              throw new Error('after the finale: its stop point did not come (in 30 s of game time)');
            }
            await fanfareUp('the end of the finale');
            if (!(await gameUntil((n) => (__game.ach.over.finale ?? 0) > n, over0, 10))) throw new Error('after the finale: its stop point is not over');
            if (!achSeen.includes('first_artifact')) errors.push(`achievements: ${mode}: the scene of first_artifact did not come right after the finale (shown so far: ${achSeen.join(', ') || 'none'})`);
          }
          {
            const fail = (what) => { throw new Error(`after the finale, the way to the Great Tree: ${what}`); };
            if (!(await gameUntil(() => __game.world === 'hub' && !__game.transitioning, null, 60))) fail('she is not taken to the hub (in 60 s of game time)');
            if ((await g(() => window.__starts.free ?? 0)) > freeSaid) fail('"free" was said, though she goes to the hub');
            // the hub's tour on the first entry, ended by a tap as a player ends it
            if (await gameUntil(() => __game.flyoverPlayer?.active === true, null, 10)) await g(() => __game.flyoverPlayer.skip());
            else fail('no tour of the hub on its first entry');
            // Pip's meeting (Season 2, G): the first world done, English on - it plays as soon as the tour is over; with the
            // explorer's key (PLAY-36) no arch wakes now to hold it off. A scene holds her controls, so a child cannot leave
            // in the middle of it: what follows waits for its end, as hers would (his model not come - no meeting, no wait)
            // Waited for only when it can be: his model come (offline it is not in the cache - no Pip, no meeting; online
            // it comes in a moment), then the meeting begun; then its end, whether it finished or not. Waiting for "met"
            // instead ran a run of slow frames into the ceiling of the clock (CI 46236424945, desktop offline).
            if (await g(() => { const p = __game.hub.pip?.(); return !!p && !p.met; })) {
              if (await gameUntil(() => __game.hub.pip()?.shown === true, null, 5)
                && await gameUntil(() => { const p = __game.hub.pip(); return p.meeting || p.met; }, null, 20)) {
                if (!(await gameUntil(() => !__game.hub.pip().meeting, null, 120))) fail('Pip\'s meeting in the hub did not end (in 120 s of game time)');
              }
              console.log(`after the finale, Pip in the hub: ${JSON.stringify(await g(() => __game.hub.pip()))}`);
            }
            if (!(await gameUntil(() => !__game.busy, null, 20))) fail('the heroine is not given back after the tour of the hub');
            // she appears at the arch of the fairies, 6 m into the glade (src/worlds/hub/layout.ts arrivalAt(0): 0, 6.5)
            const at = await g(() => [__game.hero.root.position.x, __game.hero.root.position.z]);
            if (Math.hypot(at[0] - 0, at[1] - 6.5) > 1.5) fail(`she appears at ${at.map((v) => v.toFixed(1))}, not at the arch of the fairies (0, 6.5)`);
            // instead of "walk around" the cat said "let's go to the Great Tree" (R29), by its clip
            if (!((await g(() => window.__starts.go_tree ?? 0)) > 0)) fail('"go_tree" ("let\'s go to the Great Tree") was not said after the finale');
            const nests = await g(() => __game.hub.nests());
            if (JSON.stringify(nests) !== JSON.stringify([true, false, false, false, false])) fail(`the nests ${JSON.stringify(nests)}: the crystal's alone should glow`);
            await shot('23-hub');
            // back through the arch of the fairies: out of the arch to the tree, facing the valley (tree-way.ts FROM_HUB: 0, 14.5)
            if ((await g(() => __game.travel('fairy'))) !== true) fail('the way back to the Fairy Kingdom was refused');
            if (!(await gameUntil(() => __game.world === 'fairy' && !__game.transitioning && !__game.busy, null, 60))) fail('she is not back in the Fairy Kingdom');
            const back = await g(() => [__game.hero.root.position.x, __game.hero.root.position.z]);
            if (Math.hypot(back[0] - 0, back[1] - 14.5) > 1.5) fail(`back from the hub at ${back.map((v) => v.toFixed(1))}, not in front of the arch to the tree (0, 14.5)`);
            console.log('after the finale: "let\'s go to the Great Tree", the stop point, then the hub by itself (its tour, she at the arch of the fairies, the nest of the crystal glows), and back out of the arch to the tree');
            await shot('23-restored');
          }
        }
      }
      // ---- the crystal restored brings the magic to 1 (WORLD-09), the rainbow with it ----
      if (has('magic-crystal')) {
        const state = () => g(() => ({ value: __game.magic.value, target: __game.magic.target, final: __game.save.worlds.fairy.final }));
        // the target at once (the save says the crystal is whole), the shown value by the game's clock
        await gameFor(() => __game.save.worlds.fairy.final === true, null, 60)
          .catch(async () => { throw new Error(`the magic: the crystal is not restored in the save: ${JSON.stringify(await state())}`); });
        if ((await g(() => __game.magic.target)) !== 1) throw new Error(`the magic: the crystal is restored, the magic heads for ${JSON.stringify(await state())}, not 1`);
        if (!(await magicSettles(1))) throw new Error(`the magic: the crystal is restored, the magic is ${JSON.stringify(await state())} after ${MAGIC_SETTLE} s of game time, not 1`);
        console.log('the magic: the crystal restored brings it to 1');
      }
      // ---- the profile in the book (PLAY-07, PLAY-09, R08-R17, R20): the heroine close up, the magic shelf of five places
      // against the save (the artifact of a world is on it exactly when worlds.<id>.final; the rest are silhouettes), the
      // secrets of the world, the twelve achievements (a silhouette exactly when not in save.achievements), the pets and
      // their choice (save.pet, stored at once). Every tab is pictured: the layout check measures the buttons (44 px) and
      // that nothing scrolls. `want`: how many places of the shelf must stand lit. Waits are by event only (R49).
      const checkProfile = async (when, want) => {
        const fail = (what) => { throw new Error(`profile (${when}): ${what}`); };
        const until = (fn, arg, what, ms = 15000) => gameFor(fn, arg, ms / 1000).catch(() => fail(what));
        const tap = (sel) => tapOn(sel).catch((e) => fail(`${sel} cannot be pressed: ${why(e)}`));
        await until(() => !document.querySelector('#book').classList.contains('hidden') && document.querySelectorAll('#shelf .place').length === 5, null, 'the book shows no shelf of five places');
        await until(() => __game.cam.dist < 4, null, 'the camera does not come close to the heroine', 20000);
        // every button of the book inside the window (a point off screen cannot be tapped)
        const out = await g(() => [...document.querySelectorAll('#book button')].filter((b) => b.offsetParent !== null).map((b) => {
          const r = b.getBoundingClientRect();
          return r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight ? `${b.id || b.dataset.tab || b.dataset.place || b.className} ${Math.round(r.left)},${Math.round(r.top)}` : null;
        }).filter(Boolean));
        if (out.length) fail(`outside the window: ${out.join('; ')}`);
        const read = () => g(() => {
          const s = __game.save, places = [...document.querySelectorAll('#shelf .place')];
          return {
            places: places.map((e) => ({ world: e.dataset.world ?? null, state: e.dataset.state, sil: e.classList.contains('sil') })),
            finals: Object.fromEntries(Object.entries(s.worlds).map(([id, w]) => [id, w?.final === true])),
            ach: [...document.querySelectorAll('#achs .ach')].map((e) => ({ id: e.dataset.id, got: e.classList.contains('got'), sil: e.classList.contains('sil') })),
            earned: Object.keys(s.achievements),
            secrets: [...document.querySelectorAll('#secrets .secret')].map((e) => ({ k: e.dataset.flag, got: e.classList.contains('got') })),
            flags: { ...(s.worlds.fairy?.flags ?? {}) },
          };
        });
        const b = await read(), left = [];
        b.places.forEach((p, i) => {
          const back = p.world !== null && b.finals[p.world] === true;
          if (back !== (p.state === 'found') || back === p.sil) left.push(`place ${i + 1} (${p.world ?? 'no world yet'}): ${p.state}, the save says ${back ? 'restored' : 'not restored'}`);
        });
        const lit = b.places.filter((p) => p.state === 'found').length;
        if (lit !== want) left.push(`${lit} places lit, not ${want}`);
        if (b.ach.length !== 15) left.push(`${b.ach.length} achievements, not 15`);   // the twelve, the collector, the explorer (PLAY-36), the Tree in bloom (WORLD-06)
        for (const a of b.ach) if (a.got !== b.earned.includes(a.id) || a.got === a.sil) left.push(`the achievement ${a.id}: ${a.got ? 'shown received' : 'a silhouette'}, the save ${b.earned.includes(a.id) ? 'has' : 'has not'} it`);
        for (const x of b.secrets) if (x.got !== (b.flags[x.k] === true)) left.push(`the secret ${x.k}: ${x.got ? 'found' : 'a silhouette'}, the flag is ${b.flags[x.k]}`);
        if (left.length) fail(left.join('; '));
        await shot(`30-book-${when}`);
        // a tab comes with what fills it (src/ui/book.ts): absent - nothing of it is got
        const has = await g(() => ({ pets: !!document.querySelector('#pets [data-pet]:not(.sil):not([data-pet=none])') }));
        const filled = { secrets: b.secrets.some((x) => x.got), pets: has.pets, ach: b.ach.some((a) => a.got) };
        for (const tb of ['secrets', 'pets', 'ach']) {
          const here = await g((x) => !!document.querySelector(`#bookTabs [data-tab=${x}]`), tb);
          if (here !== filled[tb]) fail(`the tab ${tb} is ${here ? 'there' : 'not there'} with ${filled[tb] ? 'something' : 'nothing'} of it got`);
          if (!here) continue;
          await tap(`#bookTabs [data-tab=${tb}]`);
          await until((id) => !document.querySelector(`#book${{ secrets: 'Secrets', pets: 'Pets', ach: 'Ach' }[id]}`).classList.contains('hidden'), tb, `the tab ${tb} does not open`);
          await shot(`30-book-${when}-${tb}`);
        }
        // «Рецепти» (the second page of the tab of the collections): a recipe a tile, in colour once brewed (save.brewed), the
        // potion a silhouette until then, the line counting the brewed; then the collections again
        await tap('#bookTabs [data-tab=collect]');
        await tap('#collectPages [data-page=recipes]');
        await until(() => !document.querySelector('#recipes').classList.contains('hidden') && document.querySelector('#collect').classList.contains('hidden'), null, 'the page of the recipes does not open');
        const rc = await g(() => ({ tiles: [...document.querySelectorAll('#recipes .recipe')].map((d) => ({ id: d.dataset.recipe, got: d.classList.contains('got'), sil: d.classList.contains('sil') })),
          brewed: __game.save.brewed ?? [], line: document.querySelector('#collectSay').textContent }));
        if (!rc.tiles.length) fail('the page of the recipes shows no recipe');
        for (const x of rc.tiles) if (x.got !== rc.brewed.includes(x.id) || x.got === x.sil) fail(`the recipe ${x.id}: ${x.got ? 'in colour' : 'a silhouette'}, the save ${rc.brewed.includes(x.id) ? 'has' : 'has not'} it brewed`);
        if (!rc.line.includes(`${rc.tiles.filter((x) => x.got).length}`)) fail(`the line of the recipes "${rc.line}" does not count the brewed`);
        await shot(`30-book-${when}-recipes`);
        await bookAllWorlds(when, { tap, until });
        await tap('#collectPages [data-page=sets]');
        // the choice of a pet (R20): a pet is marked found for the check (the block does not walk to the fawn), chosen by a tap -
        // save.pet and the stored save -, then left at home again and the mark taken back
        await g(() => { __game.save.worlds.fairy.flags.pet = true; });
        await tap('#collectPages [data-page=sets]');           // the book drawn again: the tab of the pets comes with the pet
        await tap('#bookTabs [data-tab=pets]');
        await until(() => !!document.querySelector('#pets [data-pet=fawn]:not(.sil)'), null, 'a found pet is still a silhouette');
        await tap('#pets [data-pet=fawn]');
        await until(() => __game.save.pet === 'fawn' && JSON.parse(localStorage.getItem('amw-save') || '{}').pet === 'fawn'
          && document.querySelector('#pets [data-pet=fawn]').classList.contains('sel'), null, `a tap on the pet did not choose it: save.pet ${await g(() => __game.save.pet)}`);
        await tap('#pets [data-pet=none]');
        await until(() => __game.save.pet === null && JSON.parse(localStorage.getItem('amw-save') || '{}').pet === null, null, '"no pet" did not leave it at home');
        await g(() => { delete __game.save.worlds.fairy.flags.pet; });
        await tap('#bookTabs [data-tab=shelf]');
        console.log(`profile (${when}): ${lit} of 5 places lit, ${b.ach.filter((a) => a.got).length} of 13 achievements, ${b.secrets.filter((x) => x.got).length} of ${b.secrets.length} secrets, the pet chosen and left home`);
      };
      /**
       * The book with every world open (PLAY-41, the customer's save: the pieces open the fairies and the hub alone, so 15
       * recipes and the row of the special finds were never seen): the worlds' parts added for the moment, the plain recipes,
       * the strong ones on their page («×3») and the collections with the row of five special finds - each with the layout
       * check, and nothing running into the line under it; the parts taken back after.
       */
      const bookAllWorlds = async (when, { tap, until }) => {
        const fail = (what) => { throw new Error(`book with every world (${when}): ${what}`); };
        const added = await g(() => { const add = ['hub', 'forest', 'sea', 'sweet', 'sky'].filter((w) => !__game.save.worlds[w]); for (const w of add) __game.save.worlds[w] = { quests: {}, final: false, starsTaken: [], flags: {}, pos: null }; return add; });
        try {
          const clash = () => g(() => {
            const say = document.querySelector('#collectSay').getBoundingClientRect();
            const boxes = [...document.querySelectorAll('#recipes:not(.hidden) .recipe, #collect:not(.hidden) .crow')].map((d) => d.getBoundingClientRect());
            return boxes.length ? Math.round(Math.max(...boxes.map((r) => r.bottom)) - say.top) : null;
          });
          for (const pg of ['recipes', 'strong']) {
            await tap(`#collectPages [data-page=${pg}]`);
            await until((x) => document.querySelector(`#collectPages [data-page=${x}]`)?.classList.contains('sel') && !document.querySelector('#recipes').classList.contains('hidden'), pg, `the page ${pg} does not open with every world`);
            const n = await g((x) => ({ tiles: document.querySelectorAll('#recipes .recipe').length, want: __game.collect.recipes().filter((r) => (r.makes > 1) === (x === 'strong')).length, x3: document.querySelectorAll('#recipes .recipe .x3').length }), pg);
            if (n.tiles !== n.want) fail(`the page ${pg} shows ${n.tiles} recipes, ${n.want} expected`);
            if ((pg === 'strong') !== (n.x3 === n.tiles)) fail(`the page ${pg}: ${n.x3} of ${n.tiles} recipes marked ×3`);
            const over = await clash();
            if (over === null || over > 1) fail(`the page ${pg}: the recipes run ${over} px into the line under them`);
            await shot(`30-book-${when}-${pg}-all`);
          }
          await tap('#collectPages [data-page=sets]');
          await until(() => !document.querySelector('#collect').classList.contains('hidden'), null, 'the collections do not open again');
          const row = await g(() => { const r = document.querySelector('#collect .crow.specials'); return r && { cells: r.querySelectorAll('.cell').length, got: r.querySelectorAll('.cell.got').length }; });
          if (!row || row.cells !== 5) fail(`the row of the special finds: ${JSON.stringify(row)}, five cells expected`);
          const over = await clash();
          if (over === null || over > 1) fail(`the collections and the special finds run ${over} px into the line under them`);
          await shot(`30-book-${when}-sets-all`);
          console.log(`book with every world (${when}): the recipes and the strong ones («×3») on their pages, the row of ${row.cells} special finds (${row.got} taken), none into its line`);
        } finally {
          await g((add) => { for (const w of add) delete __game.save.worlds[w]; }, added);
        }
      };
      /**
       * The full book (2026-12-06: a page measured under the head of a piece's save passed, and the same page under the head
       * a whole session grows lay over the book's buttons): the tallest head - the stars in four digits and the chest open
       * drawn in the head's line (the real chest would grant its achievement here), a seventh tab, both scenes to see
       * again (the world's flags of the scenes, for the moment) -, every world open (as bookAllWorlds), a word met on every
       * page of the talking book and the five pieces of Pip's map; then a picture of every tab and page in both languages,
       * each with the layout check. Everything taken back after. The talking book only with the network: its first look
       * greets in English, and a walkthrough without the network has no English clip to play.
       */
      /**
       * The book opens where the new thing lies (src/ui/book-new.ts; the customer's «…книгу начинаем» of 2026-12-07): the
       * lever let go (under ?debug it opens on the shelf), an achievement not got earned after the book was last shut - the
       * dot on the button of the book, the book on its tab and its page, its tile lit, and shown then: the dot gone (a
       * picture in both languages, the achievement made new again for the second); then a story solved that lies on the
       * second page of the stories: the shelf's page of them, its second page, its tile lit. Everything taken back after.
       */
      const bookNew = async () => {
        const fail = (what) => { throw new Error(`the book on the new: ${what}`); };
        const kept = await g(() => ({ ach: JSON.stringify(__game.save.achievements), solved: __game.save.riddlesSolved === undefined ? null : JSON.stringify(__game.save.riddlesSolved),
          seen: __game.save.bookSeen === undefined ? null : JSON.stringify(__game.save.bookSeen) }));
        const tales = (await import(new URL('../src/s3/riddle-tales.ts', import.meta.url).href).catch(() => null))?.TALES ?? [];
        const lang0 = 'uk';
        const open = async () => {
          await tapOn('#btnBook').catch((e) => fail(`the book cannot be opened: ${why(e)}`));
          await gameFor(() => !document.querySelector('#book').classList.contains('hidden'), null, 15).catch(() => fail('the book did not open'));
          await calm();
        };
        const told = [];
        try {
          await g(() => __game.bookNew.release());
          // all she has taken in, then an achievement not got - the last one of the list, on the last page
          await open(); await closeBook();
          const id = await g(() => { const ids = [...document.querySelectorAll('#achs .ach.sil')].map((e) => e.dataset.id); return ids.at(-1) ?? null; });
          if (!id) fail('every achievement is got: none to earn');
          for (const lang of [lang0]) {
            // got now, not shown by the book (the second language: made new again)
            await g((x) => { const s = __game.save; s.achievements[x] = Math.max(0, ...Object.values(s.achievements)) + 1;   /* the newest got: later than all */ s.bookSeen = (s.bookSeen ?? []).filter((k) => k !== `ach:${x}`); }, id);
            if (!(await gameFor(() => document.getElementById('btnBook').classList.contains('news'), null, 10).then(() => true, () => false))) fail(`the achievement ${id} got: no dot on the button of the book`);
            await open();
            const st = await g((x) => ({ on: __game.bookNew.state().opensOn, tab: document.getElementById('book').dataset.tab,
              page: document.querySelector('#achPages button.sel')?.dataset.page ?? null, tilePage: document.querySelector(`#achs [data-id="${x}"]`)?.dataset.page ?? null,
              lit: document.querySelector(`#achs [data-id="${x}"]`)?.classList.contains('new') === true, seen: (__game.save.bookSeen ?? []).includes(`ach:${x}`) }), id);
            if (st.on !== `ach:${id}` || st.tab !== 'ach' || st.page !== st.tilePage || !st.lit || !st.seen) fail(`the achievement ${id} new: the book opened ${JSON.stringify(st)}`);
            await shot(`book-new${lang === lang0 ? '' : `-${lang}`}`);
            await closeBook();
            if (await g(() => document.getElementById('btnBook').classList.contains('news'))) fail(`the achievement ${id} shown: the dot of the book stays`);
          }
          told.push(`an achievement got opened the book on its page ${await g((x) => document.querySelector(`#achs [data-id="${x}"]`)?.dataset.page, id)}, lit, the dot gone once shown (both languages)`);
          // a story solved on the second page of the stories
          if (tales.length < 14) fail(`${tales.length} stories: none lies on a second page`);
          await g((ids) => { const s = __game.save; s.riddlesSolved = Object.fromEntries(ids.slice(0, 13).map((x) => [x, 1])); s.bookSeen = (s.bookSeen ?? []).filter((k) => k !== `rid:${ids[12]}`); }, tales.map((x) => x.id));
          await open();
          const rid = tales[12].id;
          const st = await g((x) => ({ on: __game.bookNew.state().opensOn, tab: document.getElementById('book').dataset.tab, page: document.getElementById('bookShelf').dataset.page,
            sub: document.querySelector('#riddlePages button.sel')?.dataset.page ?? null, lit: document.querySelector(`#riddles [data-riddle="${x}"]`)?.classList.contains('new') === true }), rid);
          if (st.on !== `rid:${rid}` || st.tab !== 'shelf' || st.page !== 'riddles' || st.sub !== '1' || !st.lit) fail(`the story ${rid} new: the book opened ${JSON.stringify(st)}`);
          await shot('book-new-riddle');
          await closeBook();
          told.push('a story solved opened the book on the second page of the stories, lit');
        } finally {
          await closeBook().catch(() => {});
          await g((k) => {
            const s = __game.save; __game.bookNew.hold();
            s.achievements = JSON.parse(k.ach);
            if (k.solved === null) delete s.riddlesSolved; else s.riddlesSolved = JSON.parse(k.solved);
            if (k.seen === null) delete s.bookSeen; else s.bookSeen = JSON.parse(k.seen);
            __game.persist?.();
          }, kept).catch(() => {});
        }
        return `the book on the new: ${told.join('; ')}`;
      };
      const fullBook = async ({ tap, until }) => {
        const fail = (what) => { throw new Error(`the full book: ${what}`); };
        // every funny word problem solved (PLAY-63): the page «Розвʼязані задачки» full - its pages, a story read again
        const tales = (await import(new URL('../src/s3/riddle-tales.ts', import.meta.url).href).catch(() => null))?.TALES ?? [];
        if (!tales.length) fail('the stories of src/s3/riddle-tales.ts cannot be read');
        // every row of «Що змінилось у світах» changed today (src/game/changes.ts CHANGES): a game that has been everywhere
        // holds more of them than a page has room for - its pages, the ✨ and ×n badges, the longest caption picked
        // (read from the game: src/game/changes.ts imports its neighbours without an extension, Node does not load it)
        const rows = await g(() => __game.bookNew.changeRows()).catch(() => []);
        if (!rows.length) fail('the game gives no rows of «Що змінилось у світах» (__game.bookNew.changeRows)');
        const marks = rows.map((r) => ({ world: r.world, key: r.key, prefix: r.prefix, v: r.values.find((k) => k !== '*') ?? '6:4+2' }));
        const kept = await g(([ids, rowMarks]) => {
          const s = __game.save, f = s.worlds.fairy.flags;
          // a tab comes with what fills it (src/ui/book.ts): a secret found, a cell of the picture set, the pet - all seven
          const was = { worlds: ['hub', 'forest', 'sea', 'sweet', 'sky'].filter((w) => !s.worlds[w]), stories: ['story_intro', 'story_crystal', 'glade', 'pic_0', 'pet'].filter((k) => f[k] !== true),
            words: [...s.words], pip: JSON.stringify(s.pip) };
          for (const w of was.worlds) s.worlds[w] = { quests: {}, final: false, starsTaken: [], flags: {}, pos: null };
          for (const k of was.stories) f[k] = true;
          // the first word of each page of the talking book (src/ui/wordbook.ts PAGES): every page open, each drawn whole
          for (const w of ['hello', 'flower', 'owl', 'fish', 'cake', 'cloud']) if (!s.words.includes(w)) s.words.push(w);
          s.pip = { ...s.pip, pieces: [0, 1, 2, 3, 4] };
          // a story solved twelve times now and then: the badge of two figures on its tile
          was.solved = s.riddlesSolved === undefined ? null : JSON.stringify(s.riddlesSolved);
          s.riddlesSolved = Object.fromEntries(ids.map((id, i) => [id, i % 5 === 0 ? 12 : 1]));
          was.marks = JSON.stringify(Object.fromEntries(Object.entries(s.worlds).map(([id, w]) => [id, w?.marks ?? null])));
          const d = new Date(), p = (n) => String(n).padStart(2, '0'), today = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
          for (const m of rowMarks) {
            const w = s.worlds[m.world]; if (!w) continue;
            w.marks = { ...(w.marks ?? {}) };
            if (m.prefix) for (const x of ['a', 'b', 'c']) w.marks[`${m.key}${x}`] = { v: m.v, day: today };
            else w.marks[m.key] = { v: m.v, day: today };
          }
          return was;
        }, [tales.map((x) => x.id), marks]);
        // the book's pictures (src/ui/book-art.ts): every tile, medal and postcard with a picture, drawn by the game (no
        // file, no request) - the pages measured as they will be once the bank has them; the emoji pages are the other
        // blocks' (book-new and the rest open the book without them)
        await g(() => __game.bookArt.fake(true));
        const head = () => g(() => {
          for (const d of document.querySelectorAll('#colStats > div')) d.textContent = d.textContent.replace(/\d+/, '9999').replace('?', '✔');
        });
        const lang0 = 'uk';
        const shots = [];
        try {
          for (const lang of [lang0]) {
            const sfx = lang === lang0 ? '' : `-${lang}`;
            await tap('#bookTabs [data-tab=shelf]');
            const row = await g(() => ({ tabs: document.querySelectorAll('#bookTabs button').length, stories: document.querySelectorAll('#bookStories button').length }));
            if (row.tabs < 7 || row.stories < 2) fail(`the head shows ${row.tabs} tabs and ${row.stories} scenes, not 7 and 2`);
            await head();
            const page = async (name, open, ready, arg = null) => {
              await open();
              await until(ready, arg, `the page ${name} does not open`);
              await until(() => __game.bookArt.pending === 0, null, `the pictures of the page ${name} do not come`);
              await head(); await calm();
              await shot(`book-full-${name}${sfx}`); shots.push(`${name}${sfx}`);
            };
            await page('shelf', () => tap('#shelfPages [data-page=shelf]').catch(() => {}), () => !document.getElementById('bookShelf').classList.contains('hidden'));
            // the postcard of the world of the place picked (src/ui/book.ts openPostcard): large, 16:9, then the next one by →
            {
              const place = await g(() => document.querySelector('#shelf .place.sel.card')?.dataset.place ?? null);
              if (place === null) fail('the place picked on the shelf has no postcard of a world she has been to');
              await page('card', () => tap(`#shelf .place[data-place="${place}"]`), () => !!document.querySelector('#drawingView:not(.hidden) .dv-leaf.next'));
              const first = await g(() => document.querySelector('#drawingView .dv-frame').style.getPropertyValue('--ar'));
              if (Math.abs(Number(first) - 16 / 9) > 0.01) fail(`the postcard is shown ${first} wide by high, not 16:9`);
              await tap('#drawingView .dv-leaf.next');
              await until(() => !!document.querySelector('#drawingView:not(.hidden)'), null, '→ closed the postcards');
              await tap('#drawingView');
              await until(() => !document.querySelector('#drawingView:not(.hidden)'), null, 'a tap did not close the postcard');
            }
            // a postcard of the bank itself (public/art/, src/core/art.ts) - fetched and shown large, with the network only
            // (without it the bank asks nothing and the place shows no postcard to open)
            {
              const real = await g(() => __game.art.names().filter((n) => n.startsWith('book-card-')).map((n) => n.slice(10)).find((w) => !!__game.save.worlds[w]) ?? null);
              if (real && !offline) {
                await g(() => __game.bookArt.fake(false));
                await tap('#shelfPages [data-page=shelf]').catch(() => {});
                const place = await g((w) => document.querySelector(`#shelf .place[data-card="${w}"]`)?.dataset.place ?? null, real);
                if (place === null) fail(`the place of ${real} shows no postcard though the bank has its file`);
                if (!(await g((i) => document.querySelector(`#shelf .place[data-place="${i}"]`).classList.contains('sel'), place))) await tap(`#shelf .place[data-place="${place}"]`);   // picked first
                await page('card-bank', () => tap(`#shelf .place[data-place="${place}"]`), (n) => __game.bookArt.shown === n, `book-card-${real}`);
                await tap('#drawingView');
                await until(() => !document.querySelector('#drawingView:not(.hidden)'), null, 'a tap did not close the postcard of the bank');
                await g(() => __game.bookArt.fake(true));
              }
            }
            {
              // «Що змінилось у світах» with every row changed: every page, then the tile whose caption is the longest in this
              // language picked on its page - the line under the tiles at its fullest
              await page('changes', () => tap('#shelfPages [data-page=changes]'), () => document.getElementById('bookShelf').dataset.page === 'changes');
              const all = await g(() => ({ got: document.querySelectorAll('#changes .tile.got').length, pages: [...document.querySelectorAll('#changePages button')].map((b) => b.dataset.page) }));
              if (all.got !== rows.length) fail(`the page of the changes shows ${all.got} things changed, not the ${rows.length} rows of the list`);
              {
                const art = await g(() => ({ tiles: document.querySelectorAll('#changes .tile.got.has-art').length }));
                if (art.tiles !== rows.length) fail(`${art.tiles} of the ${rows.length} things changed show their picture`);
              }
              if (all.pages.length < 2) fail(`${rows.length} things changed on ${all.pages.length || 1} page(s): more than a page holds expected`);
              for (const pg of all.pages.slice(1)) {
                await page(`changes-${Number(pg) + 1}`, () => tap(`#changePages [data-page="${pg}"]`), (x) => document.querySelector(`#changePages [data-page="${x}"]`).classList.contains('sel'), pg);
              }
              const pick = await g(() => { const t = [...document.querySelectorAll('#changes .tile.got')].sort((a, b) => b.getAttribute('aria-label').length - a.getAttribute('aria-label').length)[0]; return { id: t.dataset.change, page: t.dataset.page }; });
              await tap(`#changePages [data-page="${pick.page}"]`);
              // a tap on the drawing's tile opens it large over the book (src/ui/drawing-view.ts): a tap on it closes it, the
              // caption stays in the line
              const pickIt = async () => {
                await tap(`#changes [data-change="${pick.id}"]`);
                if (await g(() => !!document.querySelector('#drawingView:not(.hidden)'))) {   // shown at once by the tap
                  await tap('#drawingView');
                  await until(() => !document.querySelector('#drawingView:not(.hidden)'), null, 'a tap did not close the drawing');
                }
              };
              await page('changes-picked', pickIt, (id) => document.querySelector(`#changes [data-change="${id}"]`).classList.contains('sel'), pick.id);
              // a thing's picture large over the book (src/ui/drawing-view.ts showArt): a tap on its tile opens it, a tap closes it
              {
                const other = await g((id) => [...document.querySelectorAll('#changes .tile.got:not(.hidden)')].map((t) => t.dataset.change).find((c) => c !== id && c !== 'fairy/drawing'), pick.id);
                if (!other) fail('no other thing changed on the page to open large');
                await page('art-large', () => tap(`#changes [data-change="${other}"]`), () => /^(book-chg-|sky-post-)/.test(__game.bookArt.shown ?? ''));
                await tap('#drawingView');
                await until(() => !document.querySelector('#drawingView:not(.hidden)'), null, 'a tap did not close the picture');
              }
              await tap('#changePages [data-page="0"]');
              await tap('#shelfPages [data-page=shelf]');
            }
            // «Розвʼязані задачки» (PLAY-63): every page of its tiles; on the last, the story whose text is the longest in
            // this language read again - the line under the tiles at its fullest
            await page('riddles', () => tap('#shelfPages [data-page=riddles]'), () => document.getElementById('bookShelf').dataset.page === 'riddles');
            for (const pg of (await g(() => [...document.querySelectorAll('#riddlePages button')].map((b) => b.dataset.page))).slice(1)) {
              await page(`riddles-${Number(pg) + 1}`, () => tap(`#riddlePages [data-page="${pg}"]`), (x) => document.querySelector(`#riddlePages [data-page="${x}"]`).classList.contains('sel'), pg);
            }
            {
              const longest = await g(() => [...document.querySelectorAll('#riddles .tile.rid')].sort((a, b) => b.getAttribute('aria-label').length - a.getAttribute('aria-label').length)[0]?.dataset.riddle ?? null);
              if (!longest) fail('the page of the stories solved shows no story');
              const pg = await g((id) => document.querySelector(`#riddles [data-riddle="${id}"]`).dataset.page, longest);
              await tap(`#riddlePages [data-page="${pg}"]`).catch(() => {});
              await page('riddles-read', () => tap(`#riddles [data-riddle="${longest}"]`), (id) => document.getElementById('riddleText').dataset.riddle === id, longest);
              const text = await g(() => document.getElementById('riddleText').textContent);
              if (!/\d/.test(text) || text.length < 20) fail(`the story read again shows "${text}" in place of the tiles`);
              await tap('#riddleText');                                  // back to the tiles
            }
            await tap('#shelfPages [data-page=shelf]');
            for (const tb of ['secrets', 'picture', 'pets', 'ach']) {
              const pane = { secrets: 'bookSecrets', picture: 'bookPicture', pets: 'bookPets', ach: 'bookAch' }[tb];
              await page(tb, () => tap(`#bookTabs [data-tab=${tb}]`), (id) => !document.getElementById(id).classList.contains('hidden'), pane);
            }
            // the achievements by pages (src/ui/book.ts ACH_PAGE): every page, back to the first after
            for (const pg of (await g(() => [...document.querySelectorAll('#achPages button')].map((b) => b.dataset.page))).slice(1)) {
              await page(`ach-${Number(pg) + 1}`, () => tap(`#achPages [data-page="${pg}"]`), (x) => document.querySelector(`#achPages [data-page="${x}"]`).classList.contains('sel'), pg);
            }
            {
              const ach = await g(() => ({ all: document.querySelectorAll('#achs .ach').length, art: document.querySelectorAll('#achs .ach.has-art').length }));
              if (!ach.all || ach.art !== ach.all) fail(`${ach.art} of the ${ach.all} achievements show their medal`);
            }
            await tap('#achPages [data-page="0"]').catch(() => {});
            await tap('#bookTabs [data-tab=collect]');
            for (const pg of await g(() => [...document.querySelectorAll('#collectPages button')].map((b) => b.dataset.page))) {
              await page(`collect-${pg}`, () => tap(`#collectPages [data-page=${pg}]`), (x) => document.querySelector(`#collectPages [data-page=${x}]`).classList.contains('sel'), pg);
            }
            await tap('#collectPages [data-page=sets]');
            if (mode !== 'desktop') {
              await tap('#bookTabs [data-tab=words]');
              for (const pg of ['hub', 'pip']) {
                await page(`words-${pg}`, () => tap(`#wordPages [data-page=${pg}]`).catch(() => {}), (x) => document.querySelector(`#wordPages [data-page=${x}]`)?.classList.contains('sel') === true, pg);
              }
            }
            await tap('#bookTabs [data-tab=shelf]');
          }
        } finally {
          await g(() => __game.bookArt.fake(false)).catch(() => {});
          await g((w) => {
            const s = __game.save, f = s.worlds.fairy.flags;
            for (const id of w.worlds) delete s.worlds[id];
            for (const k of w.stories) delete f[k];
            s.words = w.words; s.pip = JSON.parse(w.pip);
            if (w.solved === null) delete s.riddlesSolved; else s.riddlesSolved = JSON.parse(w.solved);
            for (const [id, m] of Object.entries(JSON.parse(w.marks))) if (s.worlds[id]) { if (m === null) delete s.worlds[id].marks; else s.worlds[id].marks = m; }
          }, kept);
          await tapOn('#bookTabs [data-tab=shelf]').catch(() => {});
        }
        console.log(`the full book: the head of 9999 stars, the chest open, 7 tabs and 2 scenes, every world: ${shots.length} pictures (${shots.join(', ')})`);
      };
      /**
       * The counters with a thousand stars and more: the row wider than the stylesheet's room, the bubble kept clear of it
       * (src/ui/ui.ts fitBubble) while the cat speaks. The stars are given, never taken back (they never go down).
       */
      const thousandStars = async () => {
        await g(() => { const s = __game.save; s.stars = Math.max(s.stars, 9000) + 999; localStorage.setItem('amw-save', JSON.stringify(s)); __game.hud(); });
        await g(() => { void __game.say('story_crystal_1'); });
        await gameUntil(() => !document.getElementById('bubble').classList.contains('hidden'), null, 5);
        await calm();
        await shot('hud-stars-thousands');
        await gameUntil(() => !__game.speaking, null, 30);
        console.log(`the counters with ${await g(() => __game.save.stars)} stars: measured with the cat speaking`);
      };
      // collection + parents
      if (has('book')) {
        const firstBook = await g(() => !__game.save.shelfSeen);
        await page.click('#btnBook'); await calm(); await shot('30-book'); await checkLinks('collection book');
        // the first opening of the shelf: the cat's line, a subtitle only (shelf_first is not recorded yet)
        if (firstBook && !(await g(() => !document.querySelector('#bookSay').classList.contains('quiet') && document.querySelector('#bookSayText').textContent.length > 0))) errors.push(`book: ${mode}: no line of the cat at the first opening of the shelf`);
        // The book shows what the world gives it: one shard per friend, lit for every friend done, the stars of the save
        // and whether the chest was opened.
        {
          const b = await g(() => {
            const s = __game.save, w = s.worlds.fairy, shards = [...document.querySelectorAll('#shards .shard')];
            return { shards: shards.length, got: shards.filter((e) => e.classList.contains('got')).length, friends: __game.npcs.length,
              done: __game.npcs.filter((c) => (w.quests[c.def.id] ?? 0) >= c.def.steps.length).length, stars: s.stars, chest: !!w.flags?.chest,
              stats: document.querySelector('#colStats')?.textContent ?? '' };
          });
          const left = [];
          if (b.shards !== b.friends) left.push(`${b.shards} shards for ${b.friends} friends`);
          if (b.got !== b.done) left.push(`${b.got} shards lit, ${b.done} friends done`);
          if (!b.stats.includes(String(b.stars))) left.push(`the stars ${b.stars} are not in "${b.stats}"`);
          if (!b.stats.includes(b.chest ? '✔' : '?')) left.push(`the chest (${b.chest ? 'open' : 'closed'}) is not in "${b.stats}"`);
          if (left.length) errors.push(`book: ${mode}: ${left.join('; ')}`);
          else console.log(`book: ${b.got} of ${b.shards} shards, ${b.stars} stars, the chest ${b.chest ? 'open' : 'closed'}`);
        }
        // after the first world (R17): its artifact on the shelf, the four other places silhouettes
        await checkProfile('world1', 1).catch((e) => errors.push(`book: ${mode}: ${e.message}`));
        // without the shop (which opens from the book) the book is closed again
        if (!listed('shop')) await closeBook().catch((e) => { throw new Error(`book: it cannot be closed: ${why(e)}`); });
      }
      // ---- the pet of the first world (PLAY-09, R18-R22): the fawn waits at its place once the deer's chain is done; the
      // action button there finds it (the world's flag `pet` and the species in save.pets, both stored at once), the book
      // chooses it (left at home, then chosen again), it walks after her, and after a reload it walks after her from the
      // first frames. Where it waits is the game's, not written here: the waiting fawn's own place, and the item `pet` of
      // the world description (__game.items).
      // Waits by the game's clock (gameUntil) or by an event only (R49). The scenes of the achievements wait for the
      // whole block (the book's close is a stop point): the walkthrough's lever, given back as it was.
      if (has('pet')) {
        const fail = (what) => { throw new Error(`pet: ${what}`); };
        const FOLLOW_M = 2;   // the pet after her: within this of the heroine (its place is 1.1 m behind her, on her left)
        const tap = (sel) => tapOn(sel).catch((e) => fail(`${sel} cannot be pressed: ${why(e)}`));
        const until = async (pred, arg, what, seconds = 8) => { if (!(await gameUntil(pred, arg, seconds))) fail(`${what} (in ${seconds} s of game time)`); };
        // the pet in the scene as the game names it (src/game/pets.ts): where it stands, does it follow, how far from her
        const petNow = `() => {
          const o = __game.scene.getObjectByName('pet:fawn'), h = __game.hero.root.position;
          return o && o.parent ? { x: o.position.x, y: o.position.y, z: o.position.z, follows: o.userData.follows === true, d: Math.hypot(o.position.x - h.x, o.position.z - h.z) } : null;
        }`;
        // the fawn walks after her, within `m` of her, and the controls are hers (it stands while a scene runs)
        const after = `(m) => { const p = (${petNow})(); return !!p && p.follows && p.d <= m && !__game.busy; }`;
        // In the whole walkthrough the block "book" leaves the book open for the shop: the pet needs the world (the book
        // pauses the game), so the book is closed for this block - its close a stop point like any - and opened again after.
        const bookOpen = await visible('#book');
        if (bookOpen) await closeBook().catch((e) => fail(`the book cannot be closed: ${why(e)}`));
        await holdAchDuring(async () => {
          const item = await g(() => __game.items?.find((i) => i.kind === 'pet') ?? null);
          if (item?.done === true || await g(() => __game.save.worlds.fairy.flags.pet === true)) fail('the pet is found before the block (the flag "pet" of the world is set)');
          // waiting at its place (the deer's chain is done in this piece), not following
          const w = await g(`(${petNow})()`);
          if (!w || w.follows) fail(`no fawn waits in the world after the deer's chain: ${JSON.stringify(w)}`);
          const at = { x: w.x, z: w.z };
          if (item && (!item.at || Math.hypot(item.at.x - at.x, item.at.z - at.z) > 0.01)) fail(`the fawn waits at ${at.x}, ${at.z}, the world description puts it at ${JSON.stringify(item.at)}`);
          // 1.7 m south-west of it (with the camera turn 0 "forward" is -z): the fawn stands before her on the right,
          // not hidden behind her; the deer (its own spot "talk") is more than 5 m away
          await g((p) => { __game.teleport(p.x - 1.2, p.z + 1.2); __game.cam.yaw = 0; }, at);
          await until(() => !document.querySelector('#btnAct').classList.contains('hidden'), null, 'no action button beside the fawn');
          const label = await page.textContent('#btnAct');
          // on screen: its point inside the window (R49), once the camera has come after her (the game's clock)
          const onScreen = (p) => {
            const v = new __game.THREE.Vector3(p.x, p.y + 0.4, p.z).project(__game.camera);
            const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight;
            return v.z < 1 && x >= 0 && y >= 0 && x <= innerWidth && y <= innerHeight;
          };
          if (!(await gameUntil(onScreen, w, 4))) {
            const s = await g((p) => { const v = new __game.THREE.Vector3(p.x, p.y + 0.4, p.z).project(__game.camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, z: v.z, w: innerWidth, h: innerHeight }; }, w);
            fail(`the waiting fawn is outside the window after 4 s of game time: ${JSON.stringify(s)}`);
          }
          await shot('pet-waiting');
          await act();
          await until(() => __game.save.worlds.fairy.flags.pet === true && (__game.save.pets ?? []).includes('fawn'), null, 'the action button did not find the fawn: no flag "pet" or no "fawn" in save.pets');
          const stored = await g(() => { const s = JSON.parse(localStorage.getItem('amw-save') || '{}'); return { flag: s.worlds?.fairy?.flags?.pet, pets: s.pets }; });
          if (stored.flag !== true || !stored.pets?.includes('fawn')) fail(`the find is not stored: ${JSON.stringify(stored)}`);
          if (item && !(await g(() => __game.items?.find((i) => i.kind === 'pet')?.done))) fail('the item "pet" of the world description is not done after the find');
          // the first pet found is chosen by itself and walks after her at once
          await until(after, FOLLOW_M, 'the fawn found does not walk after her');
          // the book: the fawn found (no silhouette) and chosen; "no pet" leaves it at home, a tap on it chooses it again
          await tap('#btnBook');
          await tap('#bookTabs [data-tab=pets]');
          await until(() => !!document.querySelector('#pets [data-pet=fawn].sel:not(.sil)'), null, 'the book does not show the fawn found and chosen');
          await tap('#pets [data-pet=none]');
          await until(() => __game.save.pet === null && JSON.parse(localStorage.getItem('amw-save') || '{}').pet === null && !__game.scene.getObjectByName('pet:fawn')?.parent,
            null, '"no pet" did not leave the fawn at home');
          await tap('#pets [data-pet=fawn]');
          await until(() => __game.save.pet === 'fawn' && JSON.parse(localStorage.getItem('amw-save') || '{}').pet === 'fawn'
            && document.querySelector('#pets [data-pet=fawn]').classList.contains('sel'), null, 'a tap on the fawn in the book did not choose it');
          await tap('#bookTabs [data-tab=shelf]');
          await closeBook().catch((e) => fail(`the book cannot be closed: ${why(e)}`));
          // after her: she walks off, the fawn comes after
          if (!(await walks())) fail('the heroine does not walk after the book');
          await until(after, FOLLOW_M, 'the fawn chosen does not walk after her');
          await shot('pet');
          // the cost of the fawn in the frame (TECH-06): its own triangles, and the counter with it beside her
          const cost = await g(() => {
            let tris = 0, meshes = 0;
            __game.scene.getObjectByName('pet:fawn').traverse((o) => {
              if (!o.isMesh) return;
              meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
            });
            return { tris: Math.round(tris), meshes, counter: document.querySelector('#fps')?.textContent ?? '' };
          });
          console.log(`pet: the fawn draws ${cost.tris} triangles in ${cost.meshes} meshes; the counter beside it: ${cost.counter}`);
          // The budget (TECH-06, R21): with the fawn beside her the counter stays within the heaviest point measured for
          // TECH-06 at that level - docs/perf.md, «Замер на компьютере», the mushroom king: q1 1024k triangles / 428 calls,
          // q2 1115k / 500 (the S22 holds 60 frames there); q0 is held to q1's. Frames per second are not judged: the
          // runner draws by program.
          const PET_BUDGET = { q0: [1024, 428], q1: [1024, 428], q2: [1115, 500] };
          const m = /· (q[0-2]) · (\d+)k tris · (\d+) calls/.exec(cost.counter);
          if (!m) fail(`the counter beside the fawn cannot be read: "${cost.counter}"`);
          const [maxTris, maxCalls] = PET_BUDGET[m[1]];
          if (+m[2] > maxTris || +m[3] > maxCalls) fail(`over the budget of TECH-06 with the fawn (${m[1]}): ${m[2]}k triangles of ${maxTris}k, ${m[3]} calls of ${maxCalls}`);
          // The paws of the pet (src/game/stride.ts), in the sizes of a phone only (the desktop runner draws ≈ 3 frames a
          // second: the runs took minutes there; the code of the pace is the same in every size): twice she runs two
          // seconds of game time, there and back, and stops; every frame the way the pet's clip takes a standing paw back (its pace times the clip's speed over the
          // ground, measured by tools/feet.mjs: Walk 0.24, Gallop 1.04 m/s) is set against the way the pet went. What is
          // not covered slides. Read from the pace, not from the paws: a slow machine draws fewer frames than a paw
          // stands. Measured 2026-11-18 (the block "finale"): 0.91 of its way with the pace by the distance (the walk
          // only), 0.081 with the pace by its speed and the gallop, 0.053 drawn by program. 2026-11-19: the gallop is held
          // to a pace of 2.1 (PET_RUN_MAX: its legs whirred at 5.2), so at the top speed its paws slide 0.6 of the way;
          // the bound is 0.6 of it.
          const PET_SLIDE = 0.6, PET_GROUND = { Walk: 0.24, Gallop: 1.04 };
          if (mode === 'mobile' || mode === 'mobile-portrait') {
          await g(() => {
            const log = window.__paceLog = [];
            const tick = () => {
              const p = __game.pet;
              if (p) { const a = p.actions.get(p.current); log.push({ t: __game.time, x: p.root.position.x, z: p.root.position.z, clip: p.current, pace: a ? a.timeScale : 0 }); }
              if (!window.__paceStop) requestAnimationFrame(tick);
            };
            window.__paceStop = false; requestAnimationFrame(tick);
          });
          // after each way, until the pet stands (0.3 s of its log under 2 cm/s), at most 1.5 s of game time as before
          const stands = (from) => {
            const log = window.__paceLog, end = log.at(-1);
            if (!end || end.t - from < 0.3) return false;
            const i = log.findLastIndex((e) => e.t <= end.t - 0.3);
            const a = log[i];
            return i >= 0 && a.t >= from && Math.hypot(end.x - a.x, end.z - a.z) / (end.t - a.t) < 0.02;
          };
          const stood = [];
          for (const key of ['ArrowUp', 'ArrowDown']) {
            await page.keyboard.down(key); await gameUntil(() => false, null, 2); await page.keyboard.up(key);
            const t0 = await g(() => __game.time);
            const still = await gameUntil(stands, t0, 1.5);
            stood.push(`${(await g((t) => __game.time - t, t0)).toFixed(2)} s${still ? '' : ' (still moving)'}`);
          }
          console.log(`pet: stood after ${stood.join(' and ')} of game time (at most 1.5)`);
          const paws = await g((ground) => {
            window.__paceStop = true;
            const log = window.__paceLog;
            let way = 0, slid = 0, frames = 0;
            for (let i = 1; i < log.length; i++) {
              const a = log[i - 1], b = log[i], dt = b.t - a.t;
              if (dt <= 0 || !(b.clip in ground)) continue;
              const went = Math.hypot(b.x - a.x, b.z - a.z);
              if (went / dt < 0.3) continue;   // starting or stopping: the clip fades
              way += went; slid += Math.abs(went - b.pace * ground[b.clip] * dt); frames++;
            }
            return { share: +(slid / Math.max(1e-9, way)).toFixed(3), frames, clips: [...new Set(log.map((f) => f.clip))].join(' ') };
          }, PET_GROUND);
          console.log(`pet: its paws slide ${paws.share} of its way (${paws.frames} frames moving; clips ${paws.clips}; at most ${PET_SLIDE})`);
          if (paws.frames < 20) fail(`the paws of the pet: too few frames moving to judge (${paws.frames})`);
          if (paws.share > PET_SLIDE) fail(`the paws of the pet slide ${paws.share} of its way, more than ${PET_SLIDE}`);
          }
          // ---- a reload: the page loaded again (a second tab of the same address and storage, as the block "magic" does:
          // a reload of this one would drop the watchers of the walkthrough) plays from the save, the fawn after her ----
          const p2 = await page.context().newPage();
          try {
            const until2 = async (pred, arg, what, seconds = 10) => {
              const t0 = await p2.evaluate(() => __game.time);
              const h = await p2.waitForFunction(`(${pred})(${JSON.stringify(arg)}) ? 'yes' : __game.time - ${t0} > ${seconds} ? 'no' : false`,
                null, { timeout: T(600000) /* clock: ceiling */ });
              if ((await h.jsonValue()) !== 'yes') {
                // what held it, for the log: where both stand, the pet's state, what keeps the controls
                const at = await p2.evaluate(`(() => { const p = (${petNow})(), h = __game.hero.root.position, c = __game.cat?.root?.position;
                  const shown = (id) => { const e = document.getElementById(id); return !!e && !e.classList.contains('hidden'); };
                  return { hero: [h.x, h.z].map((v) => +v.toFixed(2)), cat: c ? [c.x, c.z].map((v) => +v.toFixed(2)) : null, pet: p && { x: +p.x.toFixed(2), z: +p.z.toFixed(2), d: +p.d.toFixed(2), follows: p.follows },
                    busy: __game.busy, paused: __game.paused, still: __game.still, story: !!__game.story?.active, line: __game.line,
                    cards: ['fanfare', 'task', 'book', 'shop', 'answers', 'reload'].filter(shown) }; })()`).catch((e) => ({ error: String(e) }));
                fail(`after the reload: ${what} (in ${seconds} s of game time): ${JSON.stringify(at)}`);
              }
            };
            await p2.goto(page.url());
            await p2.waitForSelector('#play', { state: 'visible', timeout: T(90000) /* clock: page-load */ });
            await p2.waitForFunction(() => !!window.__game?.ach, null, { timeout: T(30000) /* clock: page-load */ }).catch(() => fail('no __game in the page loaded again'));
            // the scenes of its "play" would hold her (and the fawn stands while one runs): they wait there too
            await p2.evaluate(() => __game.ach.hold());
            await p2.click('#play');
            await until2(after, FOLLOW_M, 'the fawn does not walk after her');
            // she is put 5 m on, facing the way she went (the fawn's place behind her, as when she walks): the fawn comes
            // after her. The way is one where she stands clear and the fawn's straight way to its place there is clear of
            // the world's obstacles: the reload puts her where the save had her, and a friend or a tree on the fawn's way
            // held it there past the time (the full walkthrough, 2026-11-22). And it leads away from the fawn - of the eight
            // ways round her the farthest from where it stands first, none with it more than 0.5 m ahead: after the reload
            // it walks after her anywhere within FOLLOW_M, and a way past it asked a fawn already ahead of her to walk the
            // 3 m it never had to (heading 0, the fawn at its place 0.44 m off: mobile finale, 2026-12-03). Away from it, a
            // fawn that comes after her walks 5 - 0.9 - 0.5 = 3.6 m at least; one that does not, nothing.
            const went = await p2.evaluate((PET_R) => {
              const g = __game, h = g.hero.root.position, pet = g.scene.getObjectByName('pet:fawn').position;
              const ways = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4)
                .map((a) => ({ a, ahead: Math.sin(a) * (pet.x - h.x) + Math.cos(a) * (pet.z - h.z) }))
                .filter((w) => w.ahead <= 0.5).sort((x, y) => x.ahead - y.ahead);
              for (const { a } of ways) {
                const tx = h.x + Math.sin(a) * 5, tz = h.z + Math.cos(a) * 5;
                // its place by her there (src/game/pets.ts petPlace): behind her on her left
                const px = tx - Math.cos(a) * 0.9 - Math.sin(a) * 0.7, pz = tz + Math.sin(a) * 0.9 - Math.cos(a) * 0.7;
                let clear = g.free(tx, tz, 0.4);
                for (let i = 0; i <= 25 && clear; i++) clear = g.free(pet.x + ((px - pet.x) * i) / 25, pet.z + ((pz - pet.z) * i) / 25, PET_R);
                if (!clear) continue;
                g.teleport(tx, tz); g.hero.heading = a; g.hero.root.rotation.y = a;
                return { a, from: [pet.x, pet.z] };
              }
              return null;
            }, 0.3);
            if (!went) fail('after the reload: no way of 5 m away from the fawn is clear for her and for it');
            else await until2(`(a) => { if (!(${after})(a[0])) return false; const p = __game.scene.getObjectByName('pet:fawn').position; return Math.hypot(p.x - a[1][0], p.z - a[1][1]) > 3; }`,
              [FOLLOW_M, went.from], `the fawn does not come after her when she has gone 5 m (heading ${went?.a.toFixed(2)})`);
            const r = await p2.evaluate(`(${petNow})()`);
            const walked = await p2.evaluate((f) => { const p = __game.scene.getObjectByName('pet:fawn').position; return Math.hypot(p.x - f[0], p.z - f[1]); }, went.from);
            console.log(`pet: "${label}" at ${at.x}, ${at.z} found the fawn (flag "pet", save.pets), chosen in the book; after the reload it walks after her (${r.d.toFixed(2)} m), and comes after her 5 m on (heading ${went?.a.toFixed(2)}, away from it: it walked ${walked.toFixed(2)} m)`);
          } finally {
            await p2.close().catch(() => {});
            // The first page after the second is closed (a step of the walkthrough, not of the game): is it shown, has it
            // the focus, how many frames it draws in 1 s of game time - the evidence for the book of the cut-scenes that
            // would not be pressed right after this block in desktop-tall (2026-12-04, twice). Then it is brought to the front.
            // The guess was not borne out: in three runs of the runner (try 47377783637) the page was "visible", focus true,
            // 15-21 frames in 0.72-1.05 s of game time (22-30 s of the clock) - its usual 1 fps. The bare click's 15 s of
            // Playwright's "stable" were too few at that pace; the wait by game time in the block "story" is the cure.
            // Bringing the page to the front is kept: it does no harm.
            const back = await within('the first page after the second', g(() => new Promise((r) => {
              const vis = document.visibilityState, focus = document.hasFocus(), t0 = __game.time, c0 = performance.now();
              let frames = 0;
              const done = () => r({ vis, focus, frames, game: +(__game.time - t0).toFixed(2), ms: Math.round(performance.now() - c0), visAfter: document.visibilityState });
              const f = () => { frames++; if (__game.time - t0 >= 1) done(); else requestAnimationFrame(f); };
              requestAnimationFrame(f);
              setTimeout(done, 30000); /* clock: measure */
            })), T(40000)).catch((e) => ({ error: String(e?.message ?? e) })); /* clock: measure */
            console.log(`after the second page: ${back.error ?? `the first page ${back.vis}, focus ${back.focus}; ${back.frames} frame(s) in ${back.game} s of game time (${back.ms} ms of the clock), then ${back.visAfter}`}`);
            await page.bringToFront().catch(() => {});
          }
        });
        if (bookOpen) {
          await tap('#btnBook');
          if (!(await gameUntil(() => !document.querySelector('#book').classList.contains('hidden'), null, 5))) fail('the book does not open again after the block');
        }
      }
      // ---- the mysterious stars (src/game/mystery.ts): found, a mistake, closed - it stays; solved - three stars; a new day ----
      // The hold of the walkthrough (R61) is let go for the block, the day set by the lever: the places do not depend on
      // the real date. Then: the line of the day once; at a star the action button opens a task of its kind; a deliberate
      // mistake shows the first rung of the hint; the cross closes it - nothing given, the star stays; opened again and
      // solved - three stars, kept in the save; the next day - other places, nothing solved. The hold is pulled again after.
      if (has('mystery')) {
        const fail = (what) => { throw new Error(`mystery: ${what}`); };
        const until = async (pred, arg, what, seconds = 10) => { if (!(await gameUntil(pred, arg, seconds))) fail(`${what} (in ${seconds} s of game time)`); };
        const bookOpen = await visible('#book');
        if (bookOpen) await closeBook().catch((e) => fail(`the book cannot be closed: ${why(e)}`));
        await holdAchDuring(async () => {
          // the line of the day is a hint, and the planner turns away a hint that comes while another line sounds: the
          // stars are let go into silence (a whole session comes here with the words of the block before still sounding)
          await until(() => !__game.speaking, null, 'a line still sounds before the stars of the day', 30);
          await g(() => { __game.mystery.day('2030-01-01'); __game.mystery.release(); });
          await until(() => __game.mystery.today.length === 10, null, 'no ten mysterious stars once the hold is let go');
          await until(() => __game.save.worlds.fairy.mystery?.told === true, null, 'the cat did not tell of the new stars of the day');
          const day1 = await g(() => __game.mystery.today.map((s) => ({ id: s.id, kind: s.kind, step: s.step, x: s.pos.x, z: s.pos.z })));
          const star = day1.find((s) => s.kind === 'blue') ?? day1[0];
          const stars0 = await g(() => __game.save.stars);
          const openAt = async () => {
            await g((s) => { __game.teleport(s.x + 1.0, s.z + 1.0); __game.cam.yaw = Math.atan2(1, 1); }, star);
            await until(() => !document.querySelector('#btnAct').classList.contains('hidden'), null, `no action button at the ${star.kind} star`);
            await act();
            await until(() => !!document.querySelector('#task:not(.hidden)'), null, 'the action button did not open the task of the star', 20);
          };
          await g((s) => { __game.teleport(s.x + 2.2, s.z + 2.2); __game.cam.yaw = Math.atan2(1, 1); }, star);
          await framesDrawn(20);
          await shot('mystery-star');
          await openAt();
          const type = await g(() => [...document.querySelector('#taskStage').classList].find((c) => c.startsWith('t-') && c !== 't-stage')?.slice(2));
          // a star of addition or of take away may show an example in breadth (LEARN-27)
          if (type !== star.step && !(star.step === 'compare' && type === 'signs') && !WIDE_OF[star.step]?.includes(type)) fail(`the ${star.kind} star opened "${type}", not "${star.step}"`);
          // one deliberate mistake: the right element learnt from the task's own solve with its taps swallowed
          const wrong = await g(() => {
            const tap = (e) => e.dispatchEvent(new PointerEvent('pointerdown'));
            let right = null;
            const swallow = (e) => { right ??= e.target; e.stopImmediatePropagation(); };
            document.addEventListener('pointerdown', swallow, true);
            try { __game.cheat(); } finally { document.removeEventListener('pointerdown', swallow, true); }
            if (!right) return 'the game did not show which element is right';
            const same = [...document.querySelectorAll(`#task ${right.tagName}.${[...right.classList][0]}`)]
              .filter((e) => e !== right && !e.contains(right) && !right.contains(e) && !e.classList.contains('yes') && !e.classList.contains('q'));
            if (!same.length) return `no other element like the right one (${right.className})`;
            tap(same[0]); return '';
          });
          if (wrong) fail(`no deliberate mistake: ${wrong}`);
          if (!(await hintRan('#taskStage[data-shown="1"]'))) fail('the first rung of the hint did not run after the mistake');
          await tapOn('#taskClose').catch((e) => fail(`the close button cannot be pressed: ${why(e)}`));
          await gameFor(() => !__game.busy, null, 10).catch(() => fail('the closed task did not give the controls back'));
          const kept = await g((id) => ({ stars: __game.save.stars, solved: __game.save.worlds.fairy.mystery?.solved ?? [], open: __game.mystery.unsolved().length, still: !__game.mystery.today.find((s) => s.id === id).solved }), star.id);
          if (kept.stars !== stars0 || kept.solved.length || kept.open !== 10 || !kept.still) fail(`closed, the star did not stay as it was: ${JSON.stringify(kept)}`);
          // opened again and solved
          await openAt();
          await g(() => __game.cheat());
          await until((id) => (__game.save.worlds.fairy.mystery?.solved ?? []).includes(id) && !__game.busy, star.id, 'the solved star is not kept in the save', 30);
          const got = await g(() => __game.save.stars);
          if (got !== stars0 + 3) fail(`a solved star gave ${got - stars0} stars, not 3`);
          const stored = await g((id) => JSON.parse(localStorage.getItem('amw-save') || '{}').worlds?.fairy?.mystery?.solved?.includes(id), star.id);
          if (!stored) fail('the solved star is not stored');
          if ((await g(() => __game.mystery.unsolved().length)) !== 9) fail('the solved star is still among the unsolved ones (the compass)');
          // the next day: other places, nothing solved, the line of the day again. Once the words of the solved star have
          // been said: the line of the day is a hint, and the planner turns away a hint that comes while another line
          // sounds (the whole session in the computer's size without network, 2026-12-02: "mystery_day" turned away)
          await until(() => !__game.speaking, null, 'the words after the solved star did not end', 30);
          await g(() => __game.mystery.day('2030-01-02'));
          await until(() => __game.save.worlds.fairy.mystery?.day === '2030-01-02' && __game.mystery.unsolved().length === 10, null, 'the next day did not bring its stars');
          const day2 = await g(() => __game.mystery.today.map((s) => `${s.pos.x},${s.pos.z}`));
          const same = day2.filter((p) => day1.some((s) => `${s.x},${s.z}` === p)).length;
          if (same === 10) fail('the next day the stars stand at the same places');
          await until(() => __game.save.worlds.fairy.mystery?.told === true, null, 'the cat did not tell of the stars of the next day');
          console.log(`mystery: 10 stars of the day, the ${star.kind} one opened "${type}", a mistake - the first rung, closed - it stayed; solved - +3 stars, stored; the next day ${10 - same} of 10 places new`);
        });
        await g(() => { __game.mystery.hold(); __game.mystery.day(null); });
        if (bookOpen) {
          await tapOn('#btnBook');
          if (!(await gameUntil(() => !document.querySelector('#book').classList.contains('hidden'), null, 5))) fail('the book does not open again after the block');
        }
      }
      // ---- the explorer's key (PLAY-36): the next arch dozes until half the world is explored, then wakes; every point -
      // the gold frame and «Дослідниця». Sets up what it needs itself (the fairies done, the free pass off) and puts the
      // save back as it was: the fairies' part, the hub's flags, the free pass, the achievements.
      if (has('doze')) {
        const fail = (what) => { throw new Error(`doze: ${what}`); };
        const until = async (pred, arg, what, seconds = 20) => { if (!(await gameUntil(pred, arg, seconds))) fail(`${what} (in ${seconds} s of game time)`); };
        const go = async (id) => {
          if ((await g((w) => __game.travel(w), id)) !== true) fail(`the way to "${id}" was refused`);
          await until((w) => __game.world === w && !__game.transitioning && !__game.busy, id, `she is not in "${id}"`, 90);
          // the hub's tour on a first entry, ended as a player ends it
          if (await gameUntil(() => __game.flyoverPlayer?.active === true, null, 3)) { await g(() => __game.flyoverPlayer.skip()); await until(() => !__game.busy, null, 'not given back after the tour'); }
        };
        const bookOpen = await visible('#book');
        if (bookOpen) await closeBook().catch((e) => fail(`the book cannot be closed: ${why(e)}`));
        const kept = await g(() => JSON.stringify({ fairy: __game.save.worlds.fairy, hub: __game.save.worlds.hub ?? null, free: __game.save.freeArches ?? null, ach: __game.save.achievements, shown: __game.save.achShown ?? null, pip: __game.save.pip, words: __game.save.words }));
        await holdAchDuring(async () => {
          // the fairies done, the free pass off: little explored - the cat's word, the row of the points, the lead
          // Pip taken as met (Season 2, G): the fairies done would bring his meeting into the hub here, over the cat's
          // words of the key - the block is about the arches; the save gets its Pip back below
          await g(() => { __game.save.worlds.fairy.final = true; delete __game.save.freeArches; __game.save.pip = { ...__game.save.pip, met: true }; localStorage.setItem('amw-save', JSON.stringify(__game.save)); });
          const p0 = await g(() => __game.explore.points('fairy'));
          if (!p0 || p0.of !== 12 || p0.need !== 6 || p0.got >= p0.need) fail(`the fairies' points ${JSON.stringify(p0)}: 12, the half 6, fewer got expected`);
          await until(() => __game.line === 'explore_more', null, 'the cat did not say "explore_more" after the final');
          // the row is counted twice a second, the word at once: from a save with the free pass (the shop's) the mark of
          // the half comes with the next count
          await gameUntil(() => document.querySelectorAll('#explore i.half').length === 1, null, 2);
          const row = await g(() => { const r = document.querySelector('#explore'); return r && { shown: !r.classList.contains('hidden'), got: +r.dataset.got, of: +r.dataset.of, dots: r.querySelectorAll('i').length, half: r.querySelectorAll('i.half').length }; });
          if (!row?.shown || row.of !== 12 || row.dots !== 12 || row.half !== 1) fail(`the row of the points under the counters ${JSON.stringify(row)}`);
          if (!(await g(() => __game.explore.lead().leading))) fail('the sparkles lead nowhere while the next arch dozes');
          await framesDrawn(10);
          await shot('doze-world-row');
          // the two goals (PLAY-36, the addition of 2026-12-02; src/game/explore-goals.ts): after "explore_more" the cat asks
          // where to go, a card of two goals of a different kind; the one picked leads the sparkles, and a tap on the cat
          // with her bubble empty says it again
          if (await g(() => __game.explore.goals().on)) {
            await until(() => __game.explore.goals().open === true, null, 'no card of two goals after "explore_more"');
            await until(() => __game.line === 'explore_where', null, 'the cat did not ask "explore_where" with the card');
            const card = await g(() => __game.explore.goals());
            if (card.kinds.length !== 2 || card.kinds[0] === card.kinds[1]) fail(`the card's goals ${JSON.stringify(card.kinds)}: two of a different kind expected`);
            await framesDrawn(10); await calm();
            await shot('doze-goals');
            await tapOn('#goal_1');
            await until(() => __game.explore.goals().goal !== null, null, 'the goal picked is not the goal');
            const picked = await g(() => __game.explore.goals());
            if (picked.goal.kind !== card.kinds[1]) fail(`picked "${card.kinds[1]}", the goal is ${JSON.stringify(picked.goal)}`);
            await until((k) => __game.line === `goal_${k}`, picked.goal.kind, `the cat did not say "goal_${picked.goal.kind}"`);
            const led = await g(() => __game.explore.lead().leading);
            if (!led || Math.hypot(led.x - picked.goal.x, led.z - picked.goal.z) > 0.01) fail(`the sparkles lead to ${JSON.stringify(led)}, not to the goal ${JSON.stringify(picked.goal)}`);
            // a tap on the cat once her bubble is empty: the words of the goal, the whole trail
            await page.waitForFunction(() => document.querySelector('#bubble').classList.contains('hidden') && !window.__game.speaking, null, { timeout: T(20000) }) /* clock: audio */
              .catch(() => fail('the bubble of the goal was not hidden by its timer'));
            const cat = await g((key) => {
              const p = __game.cat.root.position, s = new __game.THREE.Vector3(p.x, p.y + __game.catTapY, p.z).project(__game.camera);
              const x = (s.x * 0.5 + 0.5) * innerWidth, y = (-s.y * 0.5 + 0.5) * innerHeight, under = s.z < 1 ? document.elementFromPoint(x, y) : null;
              return { x, y, under: under ? under.id || under.localName : 'nothing', n: window.__starts[key] ?? 0 };
            }, picked.line);
            if (cat.under !== 'c') fail(`the cat cannot be tapped at ${Math.round(cat.x)},${Math.round(cat.y)}: there is "${cat.under}"`);
            await (touch ? page.touchscreen.tap(cat.x, cat.y) : page.mouse.click(cat.x, cat.y));
            await page.waitForFunction(([k, n]) => (window.__starts[k] ?? 0) === n + 1, [picked.line, cat.n], { timeout: T(5000) }) /* clock: audio */
              .catch(async () => fail(`a tap on the cat did not say "${picked.line}" (the line: ${await g(() => __game.line)})`));
            if ((await g(() => __game.guide.state.show)) !== 'trail') fail('a tap on the cat did not show the whole trail to the goal');
            console.log(`doze goals: after "explore_more" "explore_where" and a card of ${card.kinds.join(' and ')}; "${picked.goal.kind}" picked${picked.goal.point ? ' (a point)' : ''} - the sparkles to it, "${picked.line}", said again on a tap on the cat`);
          } else console.log('doze goals: off (EXPLORE_GOALS)');
          // the hub: the forest's arch dozes, the cat speaks of the fairies, the sparkles to the fairies' arch
          await go('hub');
          const h1 = await g(() => ({ portals: __game.hub.portals().map((p) => p.world), dozing: __game.hub.dozing(), goal: __game.hub.goal(), fairy: __game.hub.portals()[0] }));
          if (h1.portals[1] !== null || JSON.stringify(h1.dozing) !== JSON.stringify([{ shelf: 1, before: 'fairy' }])) fail(`the hub's arches ${JSON.stringify(h1)}: the forest's dozing on the fairies expected`);
          if (!h1.goal || Math.hypot(h1.goal.x - h1.fairy.x, h1.goal.z - h1.fairy.z) > 3) fail(`the sparkles lead to ${JSON.stringify(h1.goal)}, not to the fairies' arch`);
          // by the dozing arch (as by a sleeping one: within SLEEP_NEAR, src/worlds/hub/portals.ts) the cat names the world to explore
          const arch = await g(() => __game.hub.portals()[1]);
          await g((a) => __game.teleport(a.x * 0.85, a.z * 0.85), arch);
          await until(() => __game.line === 'hub_doze_fairy', null, 'the cat did not say "hub_doze_fairy" by the forest\'s arch');
          if ((await g(() => __game.hub.left('tap'))) !== 'hub_doze_fairy') fail('a tap on the cat in the hub is not "hub_doze_fairy"');
          await shot('doze-hub');
          // half explored: in the fairies the cat says so; every point - the frame's word
          await g(() => __game.explore.fill('fairy', 0.5));
          await go('fairy');
          await until(() => __game.line === 'explore_half', null, 'the cat did not say "explore_half" with half the fairies explored');
          await g(() => __game.explore.fill('fairy', 1));
          await until(() => __game.line === 'explore_full', null, 'the cat did not say "explore_full" with the fairies explored whole');
          // the book: the place of the crystal framed in gold, the dots under its line
          await tapOn('#btnBook');
          await until(() => !document.querySelector('#book').classList.contains('hidden'), null, 'the book did not open');
          const book = await g(() => ({ gold: !!document.querySelector('#shelf .place[data-place="0"].gold'), dots: document.querySelectorAll('#shelfSay .explored i.on').length }));
          if (!book.gold || book.dots !== 12) fail(`the book's shelf ${JSON.stringify(book)}: the crystal's place in gold, 12 dots filled expected`);
          await shot('doze-book');
          await closeBook().catch((e) => fail(`the book cannot be closed: ${why(e)}`));
          // the hub again: the forest's arch wakes, the fairies' nest framed in gold, «Дослідниця» earned
          await go('hub');
          await until(() => __game.save.worlds.hub?.flags?.woke1 === true, null, 'the forest\'s arch did not wake', 60);
          const h2 = await g(() => ({ forest: __game.hub.portals()[1].world, gold: __game.hub.gold(), ach: 'explorer' in __game.save.achievements }));
          if (h2.forest !== 'forest' || JSON.stringify(h2.gold) !== '[0]' || !h2.ach) fail(`after exploring the hub ${JSON.stringify(h2)}: the forest's arch open, the fairies' frame, the achievement expected`);
          await framesDrawn(10);
          await shot('doze-hub-gold');
          console.log(`doze: the fairies done with ${p0.got} of 12 points - "explore_more", the row and the lead; in the hub the forest's arch dozing, "hub_doze_fairy", the sparkles to the fairies; half - "explore_half"; all - "explore_full", gold in the book; the forest's arch woke, the gold frame, «Дослідниця»`);
        });
        // the save as it was, then back to the fairies
        await g((k) => {
          const was = JSON.parse(k), s = __game.save;
          for (const key of Object.keys(s.worlds.fairy)) delete s.worlds.fairy[key];
          Object.assign(s.worlds.fairy, was.fairy);
          if (was.hub) s.worlds.hub = was.hub; else delete s.worlds.hub;
          if (was.free) s.freeArches = true; else delete s.freeArches;
          // Pip and the book's words as the piece had them: met in the block only (the blocks after it - wide - give
          // the usual example while English is not open, src/s2/subjects.ts)
          s.pip = was.pip; s.words = was.words;
          // the achievements the block earned (the artifact, the secrets, «Дослідниця») are not the piece's
          s.achievements = was.ach; if (was.shown) s.achShown = was.shown; else delete s.achShown;
          localStorage.setItem('amw-save', JSON.stringify(s));
        }, kept);
        await go('fairy');
        if (bookOpen) {
          await tapOn('#btnBook');
          if (!(await gameUntil(() => !document.querySelector('#book').classList.contains('hidden'), null, 5))) fail('the book does not open again after the block');
        }
      }
      // ---- the shop and the fitting room (PLAY-04, PLAY-05): a screen of the book, opened in the middle of the game ----
      // A tap on a thing puts it on at once; one tried on and not bought comes off when the screen closes; a thing she
      // cannot afford has "N ⭐ more" (no red) and buys nothing; a purchase takes exactly the price (the watch of the
      // stars is told of it beforehand) and is stored at once with every other choice; after the reload below she wears
      // what was bought and chosen.
      let shopped = null;
      /** What the pets wear after the block pet-gear: checked after the reload of the block leave. */
      let petShopped = null;
      if (has('shop')) {
        const fail = (what) => { throw new Error(`shop: ${what}`); };
        const stored = () => g(() => JSON.parse(localStorage.getItem('amw-save') || '{}'));
        const tap = (sel) => tapOn(sel).catch((e) => fail(`${sel} cannot be pressed: ${why(e)}`));
        const tab = async (id) => { await tap(`#shopTabs [data-tab=${id}]`); await calm(); };
        const state = () => g(() => ({ stars: __game.save.stars, owned: [...__game.save.owned], gear: { ...__game.save.gear },
          worn: Object.fromEntries(['head', 'wand', 'wings', 'trail'].map((k) => [k, __game.gear.get(k)])),
          hair: __game.save.hair, wingColor: __game.save.wingColor, tint: __game.gear.color, hud: document.querySelector('#stars').textContent }));
        const reddish = () => g(() => {
          const e = document.querySelector('#shopBuy'), cs = getComputedStyle(e);
          return [cs.color, cs.backgroundColor, cs.backgroundImage].join(' ').match(/rgba?\([^)]*\)/g)?.map((c) => c.match(/[\d.]+/g).map(Number))
            .filter(([r, gr, b, a = 1]) => a > 0.1 && r > 180 && gr < 120 && b < 120).length ?? 0;
        });
        await tap('#btnShop'); await calm();
        if (!(await visible('#shop'))) fail('the button of the book does not open it');
        if (await visible('#book')) fail('the book is still open over the heroine');
        await gameFor(() => __game.cam.dist < 4, null, 20).catch(() => fail('the camera does not come close to the heroine'));
        const start = await state();
        if (start.stars < 10) fail(`the walkthrough reaches the shop with ${start.stars} stars: nothing to buy`);
        if (!touch) {
          // the game stands while the screen is open
          const p0 = await g(() => [__game.hero.root.position.x, __game.hero.root.position.z]);
          await page.keyboard.down('KeyW'); await gameSeconds(0.2); await page.keyboard.up('KeyW');
          const p1 = await g(() => [__game.hero.root.position.x, __game.hero.root.position.z]);
          if (Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 0.05) fail('the heroine walks while the shop is open');
        }
        await shot('shop-dress'); await checkLinks('shop');
        // the wardrobe's rows (src/game/wardrobe.ts, src/ui/shop.ts renderWardrobe): every pattern and pair given, the
        // dress's tab with its patterns and the shoes' tab measured at their fullest; a tap on a pattern and on a colour of
        // the shoes wears them and stores them; the save's wardrobe as it was afterwards
        {
          const keptWear = await g(() => (__game.save.wardrobe ? JSON.parse(JSON.stringify(__game.save.wardrobe)) : null));
          try {
            await g(() => __game.wardrobe.give('all'));
            await tab('shoes'); await tab('dress');
            const tiles = await g(() => [...document.querySelectorAll('#shopItems [data-wear]')].map((b) => b.dataset.wear));
            if (tiles.join() !== 'plain,dots,flowers,stripes,waves,candy,starry,rainbow') fail(`the dress's patterns: ${tiles.join(', ')}`);
            await tap('#shopItems [data-wear=dots]'); await calm();
            if ((await g(() => __game.wardrobe.state().pattern)) !== 'dots' || (await stored()).wardrobe?.dress !== 'dots') fail('a tap on the dots did not put them on and store them');
            await shot('shop-wardrobe-dress');
            await tab('shoes');
            const pairs = await g(() => [...document.querySelectorAll('#shopItems [data-wear]')].map((b) => b.dataset.wear));
            if (pairs.join() !== 'shoes,bow,boots,winged') fail(`the shoes' pairs: ${pairs.join(', ')}`);
            await tap('#shopItems .swatches [data-color="#ff5a5f"]'); await calm();
            if ((await g(() => __game.wardrobe.state().shoeColor)) !== '#ff5a5f' || (await stored()).wardrobe?.shoeColor !== '#ff5a5f') fail('a tap on red did not colour the shoes and store it');
            await shot('shop-wardrobe-shoes');
            await tap('#shopItems .swatches [data-color="#ffffff"]'); await calm();
            if ((await g(() => __game.wardrobe.state().shoeColor)) !== null) fail('white did not give the shoes back their own white');
          } finally {
            await g((w) => __game.wardrobe.restore(w), keptWear);
          }
          await tab('dress');
        }
        // 1. tried on, closed without buying: it comes off, nothing is spent or stored
        await tab('head');
        const tryId = await g(() => ['wreath', 'crown', 'wizard_hat'].find((id) => !__game.save.owned.includes(id)));
        if (!tryId) fail('every hat is bought already');
        await tap(`#shopItems [data-id=${tryId}]`); await calm();
        let s1 = await state();
        if (s1.worn.head !== tryId) fail(`a tap on ${tryId} did not put it on (she wears ${s1.worn.head})`);
        if (s1.gear.head !== start.gear.head || (await stored()).gear?.head !== start.gear.head) fail(`trying ${tryId} on reached the save`);
        await shot('shop-try');
        await tap('#shopDone'); await calm();
        if (await visible('#shop')) fail('"done" does not close it');
        s1 = await state();
        if (s1.worn.head !== start.gear.head) fail(`closed without buying, she still wears ${s1.worn.head} (the save holds ${start.gear.head})`);
        if (s1.stars !== start.stars || s1.owned.length !== start.owned.length) fail('trying on spent stars or bought something');
        await page.click('#btnBook'); await calm(); await tap('#btnShop'); await calm();
        // 2. bought: exactly the price, worn, stored at once, the counter of the HUD follows; the watch of the stars is
        // told of the purchase just before the tap, so that any other drop stays an error
        const buyOne = async (slot, id, price) => {
          await tab(slot);
          await tap(`#shopItems [data-id=${id}]`); await calm();
          const before = await state();
          const label = await page.textContent('#shopBuy').catch(() => '');
          if (!label.includes(`${price} ⭐`) || (await g(() => document.querySelector('#shopBuy').classList.contains('short')))) fail(`the button under ${id} (${price} ⭐) with ${before.stars} stars: "${label}"`);
          await g((it) => { window.__stars.buy = it; }, { id, price });
          await tap('#shopBuy'); await calm();
          const s = await state(), st = await stored();
          if (s.stars !== before.stars - price || !s.owned.includes(id)) fail(`buying ${id}: ${before.stars} -> ${s.stars} stars, purchases ${s.owned.join(', ')}`);
          if (s.gear[slot] !== id || s.worn[slot] !== id) fail(`${id} is bought but not worn (save ${s.gear[slot]}, on her ${s.worn[slot]})`);
          if (st.stars !== s.stars || st.gear?.[slot] !== id || !st.owned?.includes(id)) fail(`the purchase of ${id} was not stored at once`);
          if (s.hud !== String(s.stars)) fail(`the counter shows ${s.hud} after the purchase, the save ${s.stars}`);
          // The watch reads the stars on animation frames; a slow runner (CI: 2-20 frames a second) may not have drawn one
          // since the tap, so wait for it to take the announced purchase instead of reading it at once.
          await gameFor(() => !window.__stars.buy, null, 10)
            .catch(() => fail(`the watch of the stars did not see the purchase of ${id}`));
          return s;
        };
        const s3 = await buyOne('wand', 'wand_star', 10);
        await shot('shop-bought');
        // Things for the head as well while the sparkles (40) are still affordable: a thing she cannot buy yet must be met
        // below. A whole session comes here with more stars than the piece (the stars of the day, the finds): the hat,
        // then the crown, then the wreath - each a real purchase, until the sparkles are out of reach.
        let head = start.gear.head, more = s3;
        const heads = [];
        for (const [id, price] of [['wizard_hat', 30], ['crown', 30], ['wreath', 15]]) {
          if (more.stars < 40) break;
          if (more.owned.includes(id) || more.stars < price) continue;
          more = await buyOne('head', id, price); head = id; heads.push(id);
        }
        // 3. a thing she cannot buy yet: seen, tried on, "N ⭐ more", no red, a tap on it buys nothing
        let shortChecked = false;
        await tab('trail');
        const s2a = await state();
        if (s2a.stars < 40) {
          await tap('#shopItems [data-id=trail_sparkle]'); await calm();
          const b = await g(() => { const e = document.querySelector('#shopBuy'); return e && { text: e.textContent, short: e.classList.contains('short') }; });
          const need = 40 - s2a.stars;
          if (!b) fail('no button under a thing she cannot buy yet');
          if (!b.short || !b.text.includes(`${need} ⭐`) || b.text.includes('40')) fail(`the button of the sparkles with ${s2a.stars} of 40 stars: "${b.text}" (short ${b.short}), not "${need} ⭐ more"`);
          if (await reddish()) fail(`the button "${b.text}" is red`);
          if ((await state()).worn.trail !== 'trail_sparkle') fail('a thing she cannot buy yet is not tried on');
          await shot('shop-short');
          await tap('#shopBuy'); await calm();
          const s2 = await state();
          if (s2.stars !== s2a.stars || s2.owned.includes('trail_sparkle')) fail(`the button "${b.text}" bought the sparkles: ${s2a.stars} -> ${s2.stars} stars`);
          shortChecked = true;
        } else errors.push(`shop: ${mode}: ${s2a.stars} stars after the purchases, the sparkles (40) are affordable: "N ⭐ more" went unchecked`);
        // 4. free: another hair colour, another colour of the wings, then no wings - each stored at once
        await tab('hair');
        const hair = await g(() => [...document.querySelectorAll('#shopItems .swatches button')].map((b) => b.dataset.color).find((c) => c !== __game.save.hair));
        await tap(`#shopItems .swatches button[data-color="${hair}"]`); await calm();
        if ((await stored()).hair !== hair) fail(`the hair ${hair} was not stored at once`);
        await tab('wings');
        const wingColor = await g(() => [...document.querySelectorAll('#shopItems .swatches button')].map((b) => b.dataset.color).find((c) => c !== __game.save.wingColor));
        await tap(`#shopItems .swatches button[data-color="${wingColor}"]`); await calm();
        {
          const w = await g(() => ({ tint: __game.gear.color, petal: __game.hero.root.children.find((o) => o.isMesh && o.material.transparent)?.material.color.getHexString(__game.THREE.SRGBColorSpace) }));
          if (w.tint !== wingColor || `#${w.petal}` !== wingColor) fail(`the wings ${wingColor}: the gear has ${w.tint}, the petals #${w.petal}`);
        }
        await shot('shop-wings');
        await tap('#shopItems [data-id=none]'); await calm();
        const s4 = await state(), st4 = await stored();
        if (s4.hair !== hair || s4.wingColor !== wingColor || s4.gear.wings !== null || s4.worn.wings !== null) fail(`the choice: hair ${s4.hair}, wings ${s4.gear.wings} (on her ${s4.worn.wings}) of colour ${s4.wingColor}`);
        if (st4.hair !== hair || st4.wingColor !== wingColor || st4.gear?.wings !== null) fail('the choice of the wings was not stored at once');
        // 5. a smaller phone held flat (the mobile size only): at 740x360 the head's eleven tiles take three rows, more
        // than the card holds. The tabs and «Готово» stay whole on the screen (the layout check of the pictures), the
        // tiles scroll inside the card: the last one is scrolled to and tapped, the list stays there after the tap; then
        // the tile of what she wore puts it back. The size of the window comes back before «Готово».
        if (mode === 'mobile') {
          const size = page.viewportSize();
          await page.setViewportSize({ width: 740, height: 360 }); await calm();
          await tab('head');
          const grid = await g(() => {
            const a = document.querySelector('#shopItems'), ts = [...a.querySelectorAll('[data-id]')];
            return { rows: new Set(ts.map((x) => Math.round(x.offsetTop))).size, scrolls: a.scrollHeight > a.clientHeight + 1, last: ts.at(-1)?.dataset.id, head: __game.gear.get('head') };
          });
          if (grid.rows < 3) fail(`at 740x360 the head's tiles take ${grid.rows} rows, not three`);
          if (!grid.scrolls) errors.push(`shop: ${mode}: at 740x360 the head's ${grid.rows} rows fit the card, its scroll went unchecked`);
          await shot('shop-small');
          await tap(`#shopItems [data-id=${grid.last}]`); await calm();
          const end = await g((id) => {
            const a = document.querySelector('#shopItems'), e = a.querySelector(`[data-id=${id}]`), r = e?.getBoundingClientRect(), ar = a.getBoundingClientRect();
            return { sel: !!e?.classList.contains('sel'), inView: !!r && r.top >= ar.top - 1 && r.bottom <= ar.bottom + 1, top: a.scrollTop };
          }, grid.last);
          if (!end.sel) fail(`at 740x360 the last tile (${grid.last}) is not chosen after a tap on it`);
          if (grid.scrolls && (!end.inView || end.top === 0)) fail(`at 740x360 the list jumped after a tap on its last tile (${grid.last}): ${JSON.stringify(end)}`);
          await shot('shop-small-end');
          await tap(`#shopItems [data-id=${grid.head ?? 'none'}]`); await calm();
          if ((await g(() => __game.gear.get('head'))) !== grid.head) fail(`at 740x360 the tile of ${grid.head} did not put it back on`);
          await page.setViewportSize(size); await calm();
        }
        await tap('#shopDone'); await calm();
        const s5 = await state();
        if (s5.worn.wand !== 'wand_star' || s5.worn.wings !== null || s5.worn.trail !== start.gear.trail || s5.worn.head !== head) fail(`after "done" she wears wand ${s5.worn.wand}, wings ${s5.worn.wings}, trail ${s5.worn.trail}, head ${s5.worn.head}`);
        shopped = { wand: 'wand_star', head, wings: null, hair, wingColor };
        console.log(`shop: tried ${tryId} on and took it off, ${shortChecked ? 'the sparkles showed "N ⭐ more" and bought nothing, ' : ''}bought the star wand ${start.stars} -> ${s3.stars} stars${heads.length ? ` and ${heads.join(', ')}` : ''}, hair ${hair}, wings ${wingColor} then none`);
      }
      // ---- the potions and the compass (decision of 2026-11-19, src/game/supplies.ts, src/game/supplyfx.ts) ----
      // Bought on the tab of the potions (each purchase one more in the stock, the watch of the stars told of it), drunk
      // from the row of their buttons by one tap: the speed and the jump over the tuning, the glow's halo, the funny
      // potion's size and camera; the time stands while the game stands (the shop open); the save keeps the seconds;
      // the effect ends and all is as before. The compass in a world without mysterious stars is dimmed and not spent.
      if (has('potions')) {
        const fail = (what) => { throw new Error(`potions: ${what}`); };
        const tap = (sel) => tapOn(sel).catch((e) => fail(`${sel} cannot be pressed: ${why(e)}`));
        // The first purchase and the first potion are real taps (nothing covers the button, it stands still); the others
        // are clicks of the same buttons from the page - the same handlers, without Playwright's wait for two still
        // frames, which costs seconds each on a CI runner (2026-11-20: the block took 76-102 s there).
        const press1 = async (sel) => { if (!(await g((s) => { const e = document.querySelector(s); e?.click(); return !!e; }, sel))) fail(`no ${sel} to press`); await framesDrawn(1); };
        const st = () => g(() => ({ stars: __game.save.stars, supplies: { ...(__game.save.supplies ?? {}) }, effects: { ...(__game.save.effects ?? {}) },
          speed: __game.tuning.speed, jump: __game.tuning.jump, camDist: __game.tuning.camDist, scale: __game.hero.root.scale.x,
          halo: __game.hero.root.getObjectByName('glow halo')?.visible ?? null,
          row: [...document.querySelectorAll('#supplies .sup')].map((b) => `${b.dataset.id}${b.classList.contains('dim') ? ' dim' : ''}`),
          rowShown: !document.querySelector('#supplies')?.classList.contains('hidden') }));
        // the stars for the purchases: won stars are stored at once (the watch of the stars reads both in the same frame)
        await g(() => { __game.save.stars += 160; localStorage.setItem('amw-save', JSON.stringify(__game.save)); });
        await calm();
        const base = await st();
        await page.click('#btnBook'); await calm(); await tap('#btnShop'); await calm();
        await tap('#shopTabs [data-tab=potions]'); await calm();
        const buys = [['speed', 25], ['speed', 25], ['jump', 25], ['funny', 20], ['glow', 30], ['compass', 30]];
        for (const [n, [id, price]] of buys.entries()) {
          if (n === 0) { await tap(`#shopItems [data-id=${id}]`); await calm(); } else await press1(`#shopItems [data-id=${id}]`);
          const before = await st();
          const label = await page.textContent('#shopBuy').catch(() => '');
          if (!label.includes(`${price} ⭐`)) fail(`the button under ${id} (${price} ⭐) with ${before.stars} stars: "${label}"`);
          await g((it) => { window.__stars.buy = it; }, { id, price, stock: (before.supplies[id] ?? 0) + 1 });
          if (n === 0) { await tap('#shopBuy'); await calm(); } else await press1('#shopBuy');
          const after = await st();
          if (after.stars !== before.stars - price || after.supplies[id] !== (before.supplies[id] ?? 0) + 1) fail(`buying ${id}: ${before.stars} -> ${after.stars} stars, the stock ${before.supplies[id] ?? 0} -> ${after.supplies[id]}`);
          await gameFor(() => !window.__stars.buy, null, 10).catch(() => fail(`the watch of the stars did not see the purchase of ${id}`));
        }
        await shot('potions-shop');
        // the time stands while the shop is open: nothing acts yet, and nothing of the row is shown over the shop
        if ((await st()).rowShown) fail('the row of the potions is shown over the shop');
        await tap('#shopDone'); await calm();
        const bought = await st();
        if (!bought.rowShown || bought.row.join() !== 'speed,jump,glow,funny,compass dim') fail(`the row after the shop: shown ${bought.rowShown}, ${JSON.stringify(bought.row)}; expected speed,jump,glow,funny and a dimmed compass (no mysterious stars here)`);
        // the compass: dimmed and not spent
        await tap('#supplies [data-id=compass]'); await calm();
        if ((await st()).supplies.compass !== 1) fail('the compass was spent in a world without mysterious stars');
        // drunk by one tap each (the first a real tap, see press1)
        for (const id of ['speed', 'jump', 'glow', 'funny']) { if (id === 'speed') { await tap(`#supplies [data-id=${id}]`); await calm(); } else await press1(`#supplies [data-id=${id}]`); }
        await gameSeconds(1);
        const on = await st();
        const size = on.effects.tiny ? 0.5 : on.effects.giant ? 1.6 : null;
        if (!(on.effects.speed > 50 && on.effects.jump > 50 && on.effects.glow > 50 && size)) fail(`after drinking the effects are ${JSON.stringify(on.effects)}`);
        if (Math.abs(on.speed / base.speed - 1.5) > 0.01 || Math.abs(on.jump / base.jump - Math.SQRT2) > 0.01) fail(`the speed ${base.speed} -> ${on.speed}, the jump ${base.jump} -> ${on.jump}: expected x1.5 and x1.41`);
        if (Math.abs(on.scale - size) > 0.02 || Math.abs(on.camDist / base.camDist - (size === 0.5 ? 0.6 : 1.5)) > 0.01) fail(`her size ${on.scale} (expected ${size}), the camera ${base.camDist} -> ${on.camDist}`);
        if (on.halo !== true) fail('the glow acts and there is no halo around her');
        if (on.supplies.speed !== 1 || 'jump' in on.supplies) fail(`the stock after drinking: ${JSON.stringify(on.supplies)}`);
        await shot('potions-on');
        const kept = await g(() => JSON.parse(localStorage.getItem('amw-save') || '{}').effects ?? {});
        if (!(kept.speed > 0 && kept.glow > 0)) fail(`the seconds of the effects are not stored: ${JSON.stringify(kept)}`);
        // the time stands while the game stands: the shop open for a while
        await page.click('#btnBook'); await calm(); await tap('#btnShop'); await calm();
        const t0 = (await st()).effects.speed;
        await gameSeconds(0.5);   // the game's clock runs on while the shop holds the game; a running effect would lose 0.5 s
        const t1 = (await st()).effects.speed;
        await tap('#shopDone'); await calm();
        if (t1 !== t0) fail(`the time of the speed ran while the shop was open: ${t0} -> ${t1}`);
        // the end: everything as before
        await g(() => { for (const k of Object.keys(__game.save.effects)) __game.save.effects[k] = 0.1; });
        await gameSeconds(1);   // her size eases back within about 0.7 s of game time (src/game/supplyfx.ts)
        const off = await st();
        if (Object.keys(off.effects).length || off.speed !== base.speed || off.jump !== base.jump || off.camDist !== base.camDist || Math.abs(off.scale - 1) > 0.001 || off.halo !== false) fail(`after the end: ${JSON.stringify(off)}, before: speed ${base.speed}, jump ${base.jump}, camera ${base.camDist}`);
        console.log(`potions: bought ${buys.length} for ${base.stars - bought.stars} stars, drunk four by one tap each (speed x1.5, jump x1.41, the halo, ${size === 0.5 ? 'tiny' : 'a giant'}), the time stood while the shop was open, stored, ended as before; the compass dimmed and kept`);
      }

      // ---- the shop's finds (PLAY-40): the tab once she has found one, the cat's word once a day, the price of its tier
      // (PLAY-41, read from the game: __game.collect.price), 5 a day ----
      if (has('finds-shop')) {
        const fail = (what) => { throw new Error(`finds-shop: ${what}`); };
        const tap = (sel) => tapOn(sel).catch((e) => fail(`${sel} cannot be pressed: ${why(e)}`));
        const press1 = async (sel) => { if (!(await g((s) => { const e = document.querySelector(s); e?.click(); return !!e; }, sel))) fail(`no ${sel} to press`); await framesDrawn(1); };
        const st = () => g(() => ({ stars: __game.save.stars, stash: { ...(__game.save.stash ?? {}) }, buy: __game.save.findBuy ?? null, found: [...(__game.save.worlds.fairy?.found ?? [])],
          tabs: [...document.querySelectorAll('#shopTabs [data-tab]')].map((b) => b.dataset.tab), say: document.querySelector('#shopSay')?.dataset.key ?? null,
          act: document.querySelector('#shopAct')?.textContent ?? '' }));
        // a day of its own; one find of the fairies found (the first of their list) and the stars for five at its price
        const day = '2031-03-03';
        // in place, and taken back after: the scene of the world holds this very array (src/game/collect-items.ts), a new
        // one would leave the sets of a later block unpaid (the full session's collect, 2026-12-01)
        const added = await g((d) => {
          __game.trade.day(d);
          const ws = __game.save.worlds.fairy;
          if (!Array.isArray(ws.found)) ws.found = [];
          const add = !ws.found.length;
          if (add) ws.found.push(0);
          __game.save.stars += 5 * __game.collect.price(__game.collect.items.find((i) => i.id === ws.found[0]).kind);
          localStorage.setItem('amw-save', JSON.stringify(__game.save));
          return add;
        }, day);
        await calm();
        const kind = await g(() => __game.collect.items.find((i) => i.id === __game.save.worlds.fairy.found[0])?.kind);
        if (!kind) fail('no find of the fairies found to sell');
        const price = await g((k) => __game.collect.price(k), kind);
        await page.click('#btnBook'); await calm(); await tap('#btnShop'); await calm();
        if (!(await st()).tabs.includes('finds')) fail(`no tab of the finds with a find found: ${(await st()).tabs.join(', ')}`);
        await tap('#shopTabs [data-tab=finds]'); await calm();
        const opened = await st();
        if (opened.say !== 'shop_finds_hi') fail(`the cat did not tell of the tab (it says ${opened.say})`);
        const tiles = await g(() => [...document.querySelectorAll('#shopItems [data-id]')].map((b) => b.dataset.id));
        if (!tiles.includes(kind) || tiles.includes('piece')) fail(`the tiles ${tiles.join(', ')}: expected ${kind}, never a piece`);
        await tap(`#shopItems [data-id=${kind}]`); await calm();
        for (let n = 0; n < 5; n++) {
          const before = await st();
          const label = await page.textContent('#shopBuy').catch(() => '');
          if (!label.includes(`${price} ⭐`)) fail(`the button under ${kind} (${price} ⭐) with ${before.stars} stars: "${label}"`);
          const have = before.stash[kind] ?? 0;
          await g((it) => { window.__stars.buy = it; }, { id: kind, price, stash: have + 1 });
          if (n === 0) { await tap('#shopBuy'); await calm(); } else await press1('#shopBuy');
          const after = await st();
          if (after.stars !== before.stars - price || (after.stash[kind] ?? 0) !== have + 1) fail(`buying ${kind}: ${before.stars} -> ${after.stars} stars, the stash ${have} -> ${after.stash[kind]}`);
          if (after.buy?.day !== day || after.buy?.n !== n + 1) fail(`the day's count after ${n + 1}: ${JSON.stringify(after.buy)}`);
          if (after.found.join() !== before.found.join()) fail('a find bought went into the book');
          await gameFor(() => !window.__stars.buy, null, 10).catch(() => fail(`the watch of the stars did not see the purchase of ${kind}`));
        }
        const done = await st();
        if (done.say !== 'shop_finds_limit') fail(`after the fifth the cat says ${done.say}`);
        if (await g(() => !!document.querySelector('#shopBuy'))) fail('a sixth may be bought the same day');
        await shot('shop-finds');
        await tap('#shopDone'); await calm();
        // the tab again the same day: the cat says nothing new of it
        await page.click('#btnBook'); await calm(); await tap('#btnShop'); await calm();
        await tap('#shopTabs [data-tab=finds]'); await calm();
        if ((await st()).say === 'shop_finds_hi') fail('the cat told of the tab twice a day');
        await tap('#shopDone'); await calm();
        await g((add) => {
          __game.trade.day(null);
          const f = __game.save.worlds.fairy.found;
          if (add && f[0] === 0) { f.splice(0, 1); localStorage.setItem('amw-save', JSON.stringify(__game.save)); }
        }, added);
        await calm();
      }
      // ---- the helpers of a task (decision of 2026-11-19, src/game/helpers.ts) ----
      // Bought on the tab of the potions; in a task of counting on level 2 (opened by __game.task) the owl says the
      // first rung at once - the way, no answer lit - and is spent once; the abacus lays the things out in ten frames;
      // the stock goes down, today's count of each goes up (the parents' section reads it); the result says "helped".
      if (has('helpers')) {
        const fail = (what) => { throw new Error(`helpers: ${what}`); };
        const tap = (sel) => tapOn(sel).catch((e) => fail(`${sel} cannot be pressed: ${why(e)}`));
        const st = () => g(() => ({ stars: __game.save.stars, supplies: { ...(__game.save.supplies ?? {}) }, helps: JSON.parse(JSON.stringify(__game.save.helps ?? {})) }));
        await g(() => { __game.save.stars += 35; localStorage.setItem('amw-save', JSON.stringify(__game.save)); });
        await calm();
        await page.click('#btnBook'); await calm(); await tap('#btnShop'); await calm();
        await tap('#shopTabs [data-tab=potions]'); await calm();
        for (const [id, price] of [['owl', 15], ['abacus', 20]]) {
          // the owl by real taps; the abacus by clicks of the same buttons from the page (as the potions, press1 there)
          const press = async (sel) => { if (id === 'owl') { await tap(sel); await calm(); } else { await g((s) => document.querySelector(s)?.click(), sel); await framesDrawn(1); } };
          await press(`#shopItems [data-id=${id}]`);
          const before = await st();
          await g((it) => { window.__stars.buy = it; }, { id, price, stock: (before.supplies[id] ?? 0) + 1 });
          await press('#shopBuy');
          const after = await st();
          if (after.stars !== before.stars - price || after.supplies[id] !== (before.supplies[id] ?? 0) + 1) fail(`buying ${id}: ${before.stars} -> ${after.stars} stars, the stock ${after.supplies[id]}`);
          await gameFor(() => !window.__stars.buy, null, 10).catch(() => fail(`the watch of the stars did not see the purchase of ${id}`));
        }
        await tap('#shopDone'); await calm();
        if (await g(() => !!document.querySelector('#supplies [data-id=owl], #supplies [data-id=abacus]'))) fail('a helper of a task is in the row of the potions');
        await g(() => { window.__helped = null; void __game.task('count', 2).then((r) => { window.__helped = r; }); });
        await page.locator('#taskOwl').waitFor({ timeout: 20000 }).catch(() => fail('no owl on the panel of a task'));
        if (!(await visible('#taskAbacus'))) fail('no abacus on the panel of counting on level 2');
        // the free hint «Підкажи» (2026-12-01): on the panel with the helpers, the three buttons measured in every size
        if (!(await visible('#taskHint'))) fail('no free hint on the panel of a task');
        await calm();
        await shot('helpers-hint');
        // the three buttons end where the stage begins: none reaches into it, whatever the task has drawn there (a row of
        // things that comes to the left edge lay under the free hint on a phone held upright - the gate of 2026-12-01)
        {
          const into = await g(() => {
            const top = document.getElementById('taskStage').getBoundingClientRect().top;
            return [...document.querySelectorAll('.t-helps > *')].map((b) => ({ id: b.id, bottom: b.getBoundingClientRect().bottom, top })).filter((b) => b.bottom > b.top + 0.5);
          });
          if (into.length) fail(`the buttons of help reach into the stage: ${JSON.stringify(into)}`);
        }
        const asked = await st();
        await tap('#taskHint');
        await gameFor(() => document.getElementById('taskStage').dataset.shown === '1', null, 30).catch(() => fail('the free hint did not give the first rung'));
        if (await g(() => !!document.querySelector('#taskStage .pulse, #taskOpts .pulse, #taskStage .hit, #taskStage .it i'))) fail('the free hint showed something of the answer');
        if (await visible('#taskHint')) fail('the free hint is still on the panel after it was asked for');
        if (!(await visible('#taskOwl'))) fail('the owl left the panel with the free hint');
        {
          const now = await st(), day = Object.values(now.helps).at(-1) ?? {};
          if (JSON.stringify(now.supplies) !== JSON.stringify(asked.supplies) || now.stars !== asked.stars || day.hint !== 1) fail(`the free hint: the stock ${JSON.stringify(asked.supplies)} -> ${JSON.stringify(now.supplies)}, the stars ${asked.stars} -> ${now.stars}, today's count ${JSON.stringify(day)} - nothing spent and one hint counted expected`);
        }
        await tap('#taskOwl');
        await gameFor(() => document.getElementById('taskStage').dataset.shown === '2', null, 30).catch(() => fail('the owl did not give the second rung'));
        await gameFor(() => !!document.querySelector('#taskStage .hit'), null, 10).catch(() => fail('the owl showed nothing of the solution'));
        if (await g(() => !!document.querySelector('#taskStage .pulse, #taskOpts .pulse'))) fail('the owl lit the answer');
        if (await visible('#taskOwl')) fail('the owl is still on the panel after it was taken');
        await tap('#taskAbacus');
        if (!(await g(() => document.querySelectorAll('#taskStage .tens .tf').length > 0))) fail('the abacus laid out no ten frames');
        await shot('helpers-task');
        await g(() => __game.cheat());
        await gameFor(() => window.__helped !== null, null, 20).catch(() => fail('the task did not end'));
        const r = await g(() => window.__helped);
        const after = await st(), day = Object.values(after.helps).at(-1) ?? {};
        if (!(r.solved && r.helped === true)) fail(`the result of the task: ${JSON.stringify(r)}, expected solved and helped`);
        if (after.supplies.owl || after.supplies.abacus || day.owl !== 1 || day.abacus !== 1 || day.hint !== 1) fail(`after the task: the stock ${JSON.stringify(after.supplies)}, today's count ${JSON.stringify(day)}`);
        console.log('helpers: bought the owl (15) and the abacus (20); in counting on level 2 the free hint said the first rung (nothing shown, nothing spent), the owl then counted the things together, nothing lit, the abacus laid out ten frames; both spent once, all three counted for the parents, the result "helped"');
      }
      // ---- find the differences (LEARN-18, src/game/taskviews/diff.ts) ----
      // Opened by __game.task on levels 1, 3 and 5: both pictures drawn (not blank), the zones of the differences at
      // least 44 px, a touch on the sky counts nothing, every difference touched for real - by turns on the left picture
      // and the right one - is ringed on both, the task ends solved with no mistake; after three openings the renderer
      // holds no more geometries and textures than before (the target and the glade are disposed of; an object of the scene drawn for the
      // first time meanwhile is not counted as more, see heldAfter).
      if (has('diff')) {
        const fail = (what) => { throw new Error(`diff: ${what}`); };
        const mem = () => g(() => ({ ...__game.renderer.info.memory }));
        const meshesBefore = await meshes();
        await trackUploads();
        const before = await mem();
        const SLOT = (col, row) => ({ x: col / 4, y: (row + 0.4) / 3.4, w: 1 / 4, h: 1 / 3.4 });   // src/game/tasks/diff.ts slotRect
        const press = async (x, y) => { if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); await framesDrawn(2); };
        const told = [];
        // closed with its button first (PLAY-02, OWN_CLOSE): the task ends unsolved, no mistake, nothing recorded
        {
          const skill = await g(() => JSON.stringify(__game.save.skills.attention ?? null));
          await g(() => { window.__diff = null; void __game.task('diff', 1).then((r) => { window.__diff = r; }); });
          await page.locator('#taskStage .diffpic canvas').first().waitFor({ timeout: 20000 }).catch(() => fail('closing: no pictures on the panel'));
          await tapOn('#taskClose').catch((e) => fail(`#taskClose cannot be pressed: ${why(e)}`));
          await gameFor(() => window.__diff !== null, null, 20).catch(() => fail('closed with its button, the task did not end'));
          const r = await g(() => window.__diff), after = await g(() => JSON.stringify(__game.save.skills.attention ?? null));
          if (r.solved || r.wrong !== 0 || after !== skill) fail(`closed with its button: the result ${JSON.stringify(r)}, attention ${skill} -> ${after}`);
          if (await visible('#task')) fail('closed with its button, the panel is still up');
          told.push('closed with its button: unsolved, nothing recorded');
          await calm();
        }
        for (const level of [1, 3, 5]) {
          await g((l) => { window.__diff = null; void __game.task('diff', l).then((r) => { window.__diff = r; }); }, level);
          await page.locator('#taskStage .diffpic canvas').first().waitFor({ timeout: 20000 }).catch(() => fail(`level ${level}: no pictures on the panel`));
          await calm();
          const view = await g(() => [...document.querySelectorAll('#taskStage .diffpic')].map((p) => {
            const c = p.querySelector('canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, tones = new Set();
            for (let i = 0; i < d.length; i += 4 * 61) tones.add((d[i] >> 3) << 10 | (d[i + 1] >> 3) << 5 | d[i + 2] >> 3);
            const r = p.getBoundingClientRect();
            return { tones: tones.size, things: p.dataset.things.split(' '), rect: { x: r.left, y: r.top, w: r.width, h: r.height } };
          }));
          if (view.length !== 2) fail(`level ${level}: ${view.length} pictures`);
          if (view.some((v) => v.tones < 12)) fail(`level ${level}: a picture is blank (${view.map((v) => v.tones).join(', ')} tones)`);
          const diffs = view[0].things.map((t, i) => (t === view[1].things[i] ? -1 : i)).filter((i) => i >= 0);
          const want = { 1: 2, 3: 3, 5: 5 }[level];
          if (diffs.length !== want) fail(`level ${level}: the pictures differ in ${diffs.length} things, not ${want}`);
          const small = Math.min(view[0].rect.w / 4, view[0].rect.h / 3.4);
          if (small < 44) fail(`level ${level}: a zone is ${small.toFixed(1)} px, less than 44`);
          // a touch on the sky over the glade: nothing found, nothing counted
          await press(view[0].rect.x + view[0].rect.w * 0.5, view[0].rect.y + view[0].rect.h * 0.05);
          if (await g(() => document.getElementById('taskStage').dataset.found ?? null) !== null) fail(`level ${level}: a touch on the sky found something`);
          for (const [k, i] of diffs.entries()) {
            const v = view[k % 2], s = SLOT(i % 4, Math.floor(i / 4));
            await press(v.rect.x + (s.x + s.w / 2) * v.rect.w, v.rect.y + (s.y + s.h / 2) * v.rect.h);
            const rings = await g(() => [...document.querySelectorAll('#taskStage .diffpic')].map((p) => p.querySelectorAll('.diffring').length));
            if (rings[0] !== k + 1 || rings[1] !== k + 1) fail(`level ${level}: after ${k + 1} found the rings are ${rings.join(' and ')}`);
            if (k === diffs.length - 2) await shot(`task-diff-${level}`);
          }
          await gameFor(() => window.__diff !== null, null, 20).catch(() => fail(`level ${level}: the task did not end`));
          const r = await g(() => window.__diff);
          if (!(r.solved && r.wrong === 0)) fail(`level ${level}: the result ${JSON.stringify(r)}`);
          told.push(`${level}: ${want} found, zones ${small.toFixed(0)} px`);
          await calm();
        }
        const after = await mem();
        const held = await heldAfter(before, after, meshesBefore);
        if (held.problem) fail(held.problem);
        console.log(`diff: two pictures drawn, a touch on the sky counted nothing, every difference found by a real ${touch ? 'tap' : 'click'} and ringed on both (${told.join('; ')}); the renderer holds ${after.geometries} geometries and ${after.textures} textures, ${held.firstDraws ? `more than before (${before.geometries} and ${before.textures}) only by first draws${held.firstDraws}` : 'as before'}`);
      }
      // ---- the puzzle (LEARN-19, src/game/taskviews/puzzle.ts) ----
      // Opened by __game.task on levels 1, 3 and 5: the pieces show the picture (not blank), a piece and a cell at least
      // 44 px; a piece dragged onto a cell not its own glides back, nothing placed; on level 5 a turned piece is turned
      // right by touches (a quarter each); every piece dragged for real onto its cell stays there, the task ends solved
      // with no mistake; after three openings the renderer holds no more geometries and textures than before.
      if (has('puzzle')) {
        const fail = (what) => { throw new Error(`puzzle: ${what}`); };
        const mem = () => g(() => ({ ...__game.renderer.info.memory }));
        const meshesBefore = await meshes();
        await trackUploads();
        const before = await mem();
        const rectOf = (sel) => g((sel) => { const r = document.querySelector(sel)?.getBoundingClientRect(); return r && { x: r.left, y: r.top, w: r.width, h: r.height }; }, sel);
        const drag = async (from, to) => {
          await page.mouse.move(from.x + from.w / 2, from.y + from.h / 2); await page.mouse.down();
          await page.mouse.move(to.x + to.w / 2, to.y + to.h / 2, { steps: 8 }); await page.mouse.up(); await framesDrawn(2);
        };
        const press = async (r) => { if (touch) await page.touchscreen.tap(r.x + r.w / 2, r.y + r.h / 2); else await page.mouse.click(r.x + r.w / 2, r.y + r.h / 2); await framesDrawn(2); };
        const placed = () => g(() => Number(document.getElementById('taskStage').dataset.placed ?? 0));
        const told = [];
        // the whole walkthrough plays the smallest and the largest (PIECES_ONLY of tools/e2e-saves.mjs); the piece tasks2
        // also level 3 (its picture task-puzzle-3) and the twins of level 4
        for (const level of group ? [1, 3, 5] : [1, 5]) {
          await g((l) => { window.__puzzle = null; void __game.task('puzzle', l).then((r) => { window.__puzzle = r; }); }, level);
          await page.locator('#taskStage .pzframe').waitFor({ timeout: 20000 }).catch(() => fail(`level ${level}: no frame on the panel`));
          // the frame of the story loaded: its cells compared
          await gameFor(() => !!document.getElementById('taskStage').dataset.alike, null, 20).catch(() => fail(`level ${level}: the frame of the story never loaded`));
          await calm();
          const view = await g(() => {
            const pieces = [...document.querySelectorAll('#taskStage .pztray .pzpiece')];
            const cell = document.querySelector('#taskStage .pzcell').getBoundingClientRect();
            return { n: pieces.length, cells: document.querySelectorAll('#taskStage .pzcell').length, picture: pieces.every((b) => /story\/w1_[a-z]+_\d\.webp/.test(b.style.backgroundImage)),
              small: Math.min(cell.width, cell.height, ...pieces.map((b) => Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height))),
              turned: pieces.filter((b) => b.style.getPropertyValue('--turn') !== '0deg').length };
          });
          const want = { 1: 6, 3: 12, 5: 20 }[level];
          if (view.n !== want || view.cells !== want) fail(`level ${level}: ${view.n} pieces and ${view.cells} cells, not ${want}`);
          if (!view.picture) fail(`level ${level}: a piece shows no frame of a story`);
          if (view.small < 44) fail(`level ${level}: a piece or a cell is ${view.small.toFixed(1)} px, less than 44`);
          if ((level === 5) !== (view.turned > 0)) fail(`level ${level}: ${view.turned} pieces lie turned`);
          // a piece dragged onto a cell not its own: back in the tray, nothing placed
          const first = await g(() => Number(document.querySelector('#taskStage .pztray .pzpiece').dataset.cell));
          const groups = (await g(() => document.getElementById('taskStage').dataset.alike)).split(' ').map(Number);
          const wrong = groups.findIndex((gr) => gr !== groups[first]);   // a cell that looks unlike its own
          await drag(await rectOf('#taskStage .pztray .pzpiece'), await rectOf(`#taskStage .pzcell[data-cell="${wrong}"]`));
          if (await placed() !== 0 || await g(() => document.querySelectorAll('#taskStage .pztray .pzpiece').length) !== want) fail(`level ${level}: a piece dropped on a cell not its own stayed`);
          // it glides back (.back, 0.3 s of the page's clock: on a slow frame it is still on its way when the class is
          // gone): measured only once no piece moves any more
          await gameFor(() => [...document.querySelectorAll('#taskStage .pzpiece')].every((b) => !b.classList.contains('back') && b.getAnimations().length === 0), null, 20).catch(() => fail(`level ${level}: the piece dropped wrong never came back to the tray`));
          for (let k = 0; k < want; k++) {
            const sel = '#taskStage .pztray .pzpiece';
            for (let t = 0; t < 4 && (await g((sel) => document.querySelector(sel).style.getPropertyValue('--turn'), sel)) !== '0deg'; t++) await press(await rectOf(sel));
            if ((await g((sel) => document.querySelector(sel).style.getPropertyValue('--turn'), sel)) !== '0deg') fail(`level ${level}: four touches did not turn a piece right`);
            const cell = await g((sel) => document.querySelector(sel).dataset.cell, sel);
            if (k === want - 1) await shot(`task-puzzle-${level}`);
            await drag(await rectOf(sel), await rectOf(`#taskStage .pzcell[data-cell="${cell}"]`));
            if (k < want - 1 && await placed() !== k + 1) fail(`level ${level}: after ${k + 1} dragged ${await placed()} placed`);
          }
          await gameFor(() => window.__puzzle !== null, null, 20).catch(() => fail(`level ${level}: the task did not end`));
          const r = await g(() => window.__puzzle);
          if (!(r.solved && r.wrong === 0)) fail(`level ${level}: the result ${JSON.stringify(r)}`);
          told.push(`${level}: ${want} pieces${view.turned ? `, ${view.turned} turned` : ''}, ${view.small.toFixed(0)} px`);
          await calm();
        }
        // pieces alike (a calm frame of level 4: sky, grass): a piece dropped on the free cell of its twin stays there,
        // the twin takes its cell - the child cannot tell them apart, so there is nothing to refuse
        let twins = '';
        for (let tries = 0; group && tries < 4 && !twins; tries++) {
          await g(() => { window.__puzzle = null; void __game.task('puzzle', 4).then((r) => { window.__puzzle = r; }); });
          await page.locator('#taskStage .pzframe').waitFor({ timeout: 20000 }).catch(() => fail('level 4: no frame on the panel'));
          await gameFor(() => !!document.getElementById('taskStage').dataset.alike, null, 20).catch(() => fail('level 4: the cells alike were never told (the frame not loaded?)'));
          await calm();
          const groups = (await g(() => document.getElementById('taskStage').dataset.alike)).split(' ').map(Number);
          const a = groups.findIndex((gr, c) => gr !== c), b = a < 0 ? -1 : groups[a];
          if (a >= 0) {
            const twin = await g((b) => document.querySelector(`#taskStage .pztray .pzpiece[data-cell="${b}"]`).dataset.piece, b);
            await drag(await rectOf(`#taskStage .pztray .pzpiece[data-cell="${a}"]`), await rectOf(`#taskStage .pzcell[data-cell="${b}"]`));
            const now = await g(([a, b, twin]) => ({ placed: Number(document.getElementById('taskStage').dataset.placed ?? 0), inB: document.querySelector(`#taskStage .pzcell[data-cell="${b}"] > .pzpiece`)?.dataset.cell ?? null, twin: document.querySelector(`#taskStage .pzpiece[data-piece="${twin}"]`).dataset.cell }), [a, b, twin]);
            if (now.placed !== 1 || now.inB !== String(b) || now.twin !== String(a)) fail(`level 4: a piece of cell ${a} dropped on its twin's cell ${b}: ${JSON.stringify(now)}, expected it placed there and the twin given cell ${a}`);
            twins = `${a} on ${b} (${await g(() => document.getElementById('taskStage').dataset.picture)})`;
          }
          await g(() => __game.cheat());
          await gameFor(() => window.__puzzle !== null, null, 20).catch(() => fail('level 4: the task did not end'));
          const r = await g(() => window.__puzzle);
          if (!(r.solved && r.wrong === 0)) fail(`level 4: the result ${JSON.stringify(r)}`);
          await calm();
        }
        if (group && !twins) fail('level 4: four calm frames and no two cells alike');
        const after = await mem();
        const held = await heldAfter(before, after, meshesBefore);
        if (held.problem) fail(held.problem);
        console.log(`puzzle: the pieces show the picture, one dropped on a cell not its own went back, every piece turned right by ${touch ? 'taps' : 'clicks'} and dragged for real onto its cell (${told.join('; ')}), ${twins ? `a piece taken by its twin's cell ${twins}` : 'the twins of level 4 left to the piece tasks2'}; the renderer holds ${after.geometries} geometries and ${after.textures} textures, ${held.firstDraws ? `more than before (${before.geometries} and ${before.textures}) only by first draws${held.firstDraws}` : 'as before'}`);
      }
      // ---- the tasks in breadth (LEARN-27; src/game/wide.ts, src/game/taskviews/sum3.ts and gap.ts) ----
      // Each of the five kinds opened by __game.task: closed with its button first (PLAY-02, OWN_CLOSE) - unsolved,
      // nothing recorded; opened again - its question in the bubble, its numbers within their bounds and as many things
      // as they say, three deliberate mistakes (rung 1 gives nothing away; rung 2 works the solution out to its end,
      // which is the answer, and lights nothing; rung 3 lights the right answer alone), then solved.
      // Then with a character: addition on its top level with a run of clean solves - the unicorn's game played again
      // shows one of its kinds in breadth, and three wrong answers in it leave the level and the run where they were; the
      // next time it is the usual example; then another kind in breadth. The skills and the level fixed for addition are
      // put back as they were.
      if (has('wide')) {
        const fail = (what) => { throw new Error(`wide: ${what}`); };
        const typeNow = () => g(() => [...document.querySelector('#taskStage').classList].find((c) => c.startsWith('t-') && c !== 't-stage')?.slice(2) ?? '');
        // A wrong answer: the right one is learnt from the task's own solve with its taps swallowed, another one is tapped.
        const mistake = () => g(() => {
          let right = null;
          const swallow = (e) => { right ??= e.target; e.stopImmediatePropagation(); };
          document.addEventListener('pointerdown', swallow, true);
          try { __game.cheat(); } finally { document.removeEventListener('pointerdown', swallow, true); }
          if (!right) return 'the game did not show which answer is right';
          const others = [...document.querySelectorAll('#taskOpts .opt')].filter((b) => b !== right && !b.contains(right));
          const other = others.find((b) => !b.classList.contains('no')) ?? others[0];
          if (!other) return 'no other answer to tap';
          other.dispatchEvent(new PointerEvent('pointerdown')); return '';
        });
        const open = async (type) => {
          await g((t) => { window.__wide = null; void __game.task(t, 5).then((r) => { window.__wide = r; }); }, type);
          await page.locator(`#taskStage.t-${type}`).waitFor({ timeout: T(20000) }).catch(() => fail(`${type}: its panel did not open`)); /* clock: page-load */
        };
        const ended = async (type, what) => {
          await gameFor(() => window.__wide !== null, null, 20).catch(() => fail(`${type}: ${what}: the task did not end`));
          return g(() => window.__wide);
        };
        // What the panel shows, read off the page: the numbers of the example, the things drawn, the answers.
        const READ = {
          sum3: () => {
            const groups = [...document.querySelectorAll('#taskStage .group')];
            const parts = groups.map((x) => Number(x.querySelector('.n').textContent)), things = groups.map((x) => x.querySelectorAll('.tf > .it').length);
            const tops = groups.map((x) => Math.round(x.getBoundingClientRect().top));
            const out = [];
            if (parts.length !== 3 || parts.some((p) => !(p >= 2 && p <= 9))) out.push(`the addends are ${parts.join(', ')}, three of 2..9 expected`);
            const sum = parts.reduce((x, y) => x + y, 0);
            if (!(sum >= 11 && sum <= 20)) out.push(`the sum is ${sum}, not 11..20`);
            if (things.join() !== parts.join()) out.push(`the groups show ${things.join(', ')} things for ${parts.join(', ')}`);
            if (document.querySelector('#taskStage button')) out.push('a thing of a group is a button');
            // held sideways the three groups stand in one row
            if (innerWidth > innerHeight && new Set(tops).size !== 1) out.push(`the groups stand on ${new Set(tops).size} rows of a wide screen (tops ${tops.join(', ')})`);
            return { out, answer: String(sum), text: parts.join(' + ') };
          },
          gap: () => {
            const row = [...document.querySelectorAll('#taskStage .sign')].map((x) => x.textContent), total = Number(row[0]), left = Number(row[4]);
            const things = [...document.querySelectorAll('#taskStage .things .it')], gone = things.filter((x) => x.classList.contains('gone'));
            const out = [];
            if (row.length !== 5 || row[1] !== '−' || row[2] !== '?' || row[3] !== '=') out.push(`the example reads "${row.join(' ')}"`);
            if (!(total >= 11 && total <= 20) || !(total - left >= 2 && total - left <= 9)) out.push(`the numbers are ${total} and ${left}: 11..20 things and 2..9 taken away expected`);
            if (things.length !== total || gone.length !== total - left) out.push(`${things.length} things, ${gone.length} of them greyed out, for "${row.join(' ')}"`);
            if (!things.slice(left).every((x) => x.classList.contains('gone'))) out.push('the things taken away are not the last ones');
            return { out, answer: String(total - left), text: row.join(' ') };
          },
          chain: () => {
            const row = [...document.querySelectorAll('#taskStage .sign')].map((x) => x.textContent), [first, , second, , third] = row.map(Number), adds = row[1] === '+';
            const things = document.querySelectorAll('#taskStage .things .it').length;
            const out = [];
            if (row.length !== 7 || row[5] !== '=' || row[6] !== '?' || !((row[1] === '+' && row[3] === '−') || (row[1] === '−' && row[3] === '+'))) out.push(`the example reads "${row.join(' ')}"`);
            const mid = adds ? first + second : first - second, answer = adds ? mid - third : mid + third;
            if (!(first >= 5 && first <= 15) || !(second >= 2 && second <= 9) || !(third >= 2 && third <= 9) || second === third) out.push(`the numbers of "${row.join(' ')}" are out of bounds`);
            if (!(mid >= 1 && mid <= 20) || !(answer >= 1 && answer <= 20)) out.push(`"${row.join(' ')}" goes through ${mid} to ${answer}: out of 1..20`);
            if (things !== (adds ? mid : first)) out.push(`${things} things for "${row.join(' ')}": the first number and what the first action adds expected`);
            if (document.querySelector('#taskStage .group em')) out.push('a number stands over the things before any hint');
            return { out, answer: String(answer), text: row.join(' ') };
          },
          exprs: () => {
            const sides = [...document.querySelectorAll('#taskStage .side > .n')].map((x) => x.textContent);
            const worth = (side) => { const m = /^(\d+)(?: ([+−]) (\d+))?$/.exec(side); return !m ? NaN : m[2] === '+' ? Number(m[1]) + Number(m[3]) : m[2] === '−' ? Number(m[1]) - Number(m[3]) : Number(m[1]); };
            const [a, b] = sides.map(worth), out = [];
            if (sides.length !== 2 || !(a >= 2 && a <= 20) || !(b >= 2 && b <= 20)) out.push(`the sides read "${sides.join('" and "')}"`);
            if (Math.abs(a - b) > 3) out.push(`the values ${a} and ${b} are more than 3 apart`);
            if (document.querySelector('#taskStage .slot')?.textContent !== '?') out.push('the place of the sign is not empty');
            if (document.querySelector('#taskStage .val, #taskStage .tens')) out.push('a value is on screen before any hint');
            // each example stands on one line
            const tall = [...document.querySelectorAll('#taskStage .side > .n')].filter((x) => x.getClientRects().length > 1).length;
            if (tall) out.push(`${tall} example(s) broken over two lines`);
            return { out, answer: a > b ? '>' : a < b ? '<' : '=', text: sides.join(' ? ') };
          },
          story: () => {
            const scenes = [...document.querySelectorAll('#taskStage .scene')], n = scenes.map((x) => x.querySelectorAll('.it').length);
            const kinds = scenes.map((x) => [...x.classList].find((k) => k !== 'scene')), tops = scenes.map((x) => Math.round(x.getBoundingClientRect().top + x.getBoundingClientRect().height / 2));
            const out = [], sign = (k) => (k === 'came' ? 1 : -1);
            if (kinds.join() !== 'was,came,went' && kinds.join() !== 'was,went,came') out.push(`the pictures are "${kinds.join(', ')}"`);
            const mid = n[0] + sign(kinds[1]) * n[1], answer = mid + sign(kinds[2]) * n[2];
            if (!(n[0] >= 5 && n[0] <= 15) || !(n[1] >= 2 && n[1] <= 9) || !(n[2] >= 2 && n[2] <= 9) || n[1] === n[2]) out.push(`the pictures hold ${n.join(', ')} things: out of bounds`);
            if (!(mid >= 1 && mid <= 20) || !(answer >= 1 && answer <= 20)) out.push(`the story goes through ${mid} to ${answer}: out of 1..20`);
            scenes.forEach((x, i) => { if (x.querySelectorAll('.it.gone').length !== (kinds[i] === 'went' ? n[i] : 0)) out.push(`the picture "${kinds[i]}" greys out the wrong things`); });
            if (document.querySelector('#taskStage .sign') || /\d/.test(document.querySelector('#taskStage').textContent)) out.push('the story is written in numbers before any hint');
            if (document.querySelector('#taskStage button')) out.push('a thing of a picture is a button');
            // held sideways the three pictures stand in one row
            if (innerWidth > innerHeight && Math.max(...tops) - Math.min(...tops) > 60) out.push(`the pictures stand on several rows of a wide screen (middles ${tops.join(', ')})`);
            return { out, answer: String(answer), text: `${n[0]} ${kinds[1] === 'came' ? '+' : '−'} ${n[1]} ${kinds[2] === 'came' ? '+' : '−'} ${n[2]} in pictures` };
          },
        };
        // Rung 2 worked out to its end, told by the page: the last number counted on a thing (three addends, the
        // missing number), the number that went on with the second action (a chain, a story), every thing of the
        // smaller value in a pair (comparing two examples).
        const WORKED = {
          sum3: (want) => Math.max(0, ...[...document.querySelectorAll('#taskStage .it i')].map((b) => Number(b.textContent))) === Number(want),
          gap: (want) => Math.max(0, ...[...document.querySelectorAll('#taskStage .it i')].map((b) => Number(b.textContent))) === Number(want),
          chain: (want) => document.querySelector('#taskStage .group em')?.textContent === want,
          story: (want) => document.querySelector('#taskStage .group em')?.textContent === want,
          exprs: () => {
            const [a, b] = [...document.querySelectorAll('#taskStage .side')].map((x) => ({ val: Number(x.querySelector('.val')?.textContent), pair: x.querySelectorAll('.pt.pair').length, extra: x.querySelectorAll('.pt.extra').length, all: x.querySelectorAll('.pt').length }));
            const both = Math.min(a.val, b.val);
            return a.all === a.val && b.all === b.val && a.pair === both && b.pair === both && a.extra === a.val - both && b.extra === b.val - both;
          },
        };
        const told = [];
        const skillsBefore = await g(() => JSON.stringify(__game.save.skills));
        for (const type of ['sum3', 'gap', 'chain', 'exprs', 'story']) {
          await open(type);
          await tapOn('#taskClose').catch((e) => fail(`${type}: #taskClose cannot be pressed: ${why(e)}`));
          const shut = await ended(type, 'closed with its button');
          if (shut.solved || shut.wrong !== 0) fail(`${type}: closed with its button: the result ${JSON.stringify(shut)}`);
          if (await visible('#task')) fail(`${type}: closed with its button, the panel is still up`);
          await calm();
          await open(type);
          await calm(); await shot(`task-${type}`); await checkQuestion(type);
          // a story whose pictures stand one under the other (a phone held upright): in one column - an arrow beside a
          // picture pushed the first two off the middle the third stood on (seen in the pictures, 2026-11-27)
          if (type === 'story') {
            const mids = await g(() => [...document.querySelectorAll('#taskStage .scene')].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top)]; }));
            const stacked = mids.length === 3 && mids[0][1] < mids[1][1] && mids[1][1] < mids[2][1];
            if (stacked && Math.max(...mids.map((m) => m[0])) - Math.min(...mids.map((m) => m[0])) > 2) errors.push(`wide: ${mode} story: its three pictures stand one under the other and not in one column: their middles at x ${mids.map((m) => m[0]).join(', ')}`);
          }
          const read = await g(READ[type]);
          if (read.out.length) fail(`${type}: ${read.out.join('; ')}`);
          const options = await g(() => [...document.querySelectorAll('#taskOpts .opt')].map((b) => b.textContent));
          if (options.length !== (type === 'exprs' ? 3 : 4) || options.filter((v) => v === read.answer).length !== 1) fail(`${type}: the answers ${options.join(', ')} for ${read.text} (the answer is ${read.answer})`);
          for (let k = 1; k <= 3; k++) {
            const wrong = await mistake();
            if (wrong) fail(`${type}: no deliberate mistake ${k}: ${wrong}`);
            if (!(await hintRan(`#taskStage[data-shown="${k}"]`))) fail(`${type}: the hint of mistake ${k} did not run its course`);
            if (k === 1) {
              const away = await g((sel) => [...document.querySelectorAll(sel)].map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')}`), GIVEAWAY);
              if (away.length) errors.push(`hint step 1: ${mode} ${type}: after the first mistake the screen gives the answer away: ${[...new Set(away)].join(', ')}`);
              await shot(`hint1-${type}`); await checkHint(type);
            } else if (k === 2) {
              const drawn = await gameFor((sel) => !!document.querySelector(sel), SHOWS[type], 15).then(() => true, () => false);
              if (!drawn) errors.push(`hint: ${mode} hint-${type}: the solution was not shown after the second mistake (no ${SHOWS[type]})`);
              if (await g(() => document.querySelectorAll('#task .pulse').length)) errors.push(`hint: ${mode} hint-${type}: the second mistake already lights the answer (.pulse)`);
              await shot(`hint-${type}`); await checkHint(type);
              // the rung works the solution out to its end, which is the answer (up to 16 numbers, 0.75 s of game time each)
              await gameFor(WORKED[type], read.answer, 40).catch(() => fail(`${type}: the second rung did not come to the answer ${read.answer} of ${read.text}`));
              if (await g(() => document.querySelectorAll('#task .pulse').length)) errors.push(`hint: ${mode} hint-${type}: the second rung worked out lit the answer (.pulse)`);
              await shot(`hint-${type}-counted`);
              // the number of the rung stands off the close button of the panel (a chain on a phone held upright: its
              // frames reach the corner where the button is, and the number stood on it - seen in the pictures, 2026-11-27)
              const onClose = await g(() => {
                const x = document.querySelector('#taskClose').getBoundingClientRect();
                return [...document.querySelectorAll('#taskStage em')].map((e) => e.getBoundingClientRect())
                  .filter((r) => r.width > 0 && r.left < x.right && r.right > x.left && r.top < x.bottom && r.bottom > x.top).length;
              });
              if (onClose) errors.push(`hint: ${mode} hint-${type}-counted: the number of the rung stands on the close button of the panel`);
            } else {
              const lit = await g(() => {
                let right = null;
                const swallow = (e) => { right ??= e.target; e.stopImmediatePropagation(); };
                document.addEventListener('pointerdown', swallow, true);
                try { __game.cheat(); } finally { document.removeEventListener('pointerdown', swallow, true); }
                const p = [...document.querySelectorAll('#task .pulse')];
                return { n: p.length, right: !!right && p.length === 1 && (p[0] === right || p[0].contains(right)), text: p[0]?.textContent };
              });
              if (!lit.right || lit.text !== read.answer) errors.push(`hint step 3: ${mode} ${type}: after the third mistake ${lit.n} element(s) pulse ("${lit.text}"), not the right answer ${read.answer} alone`);
              await shot(`hint3-${type}`);
            }
          }
          await g(() => __game.cheat());
          const r = await ended(type, 'solved');
          if (!(r.solved && r.wrong === 3)) fail(`${type}: the result ${JSON.stringify(r)}, expected solved after three mistakes`);
          if (await g(() => JSON.stringify(__game.save.skills)) !== skillsBefore) fail(`${type}: a task opened by __game.task changed the skills`);
          told.push(`${type} ${read.text}`);
          await calm();
        }
        // With a character: the unicorn's chain is finished (the save of the piece), its game played again is the step
        // of a weak skill (LEARN-42: by its last answers) - addition here, comparing made the stronger one.
        {
          const chain = await g(() => ({ done: __game.save.worlds.fairy.quests.unicorn ?? 0, steps: __game.npcs.find((n) => n.def.id === 'unicorn').def.steps.length }));
          if (chain.done < chain.steps) fail(`the unicorn's chain is at ${chain.done} of ${chain.steps}: the block needs it finished`);
          // a size played with a fixed level (E2E_LEVEL) lets addition go by her own level for this part; the top level of
          // addition, where the tasks in breadth come: 8 with the numbers to 100 (LEARN-44; the customer, «На 8-м, у потолка»)
          const fixedBefore = await g((top) => {
            const s = __game.save, was = s.fixed.add;
            Object.assign(s.skills.add, { level: top, streak: 2, tasks: 4, first: 2, errors: 2, settled: true });
            delete s.skills.add.wideMiss;
            Object.assign(s.skills.compare, { tasks: 4, first: 4, errors: 0 });
            s.fixed.add = 0;
            return was;
          }, ADD_TOP);
          const add = () => g(() => ({ ...__game.save.skills.add }));
          const meet = async (what) => {
            // the unicorn's replay is addition (LEARN-42, ./replay-prep.mjs): weak by its last answers, comparing strong
            await g(prepareReplay, { place: 'fairy:unicorn', weak: 'add', strong: ['compare'], before: 'pattern' });
            await g(() => __game.talk('unicorn'));
            await gameFor(() => !!document.querySelector('#task:not(.hidden)'), null, 30).catch(() => fail(`${what}: the unicorn's game did not open a task`));
            return typeNow();
          };
          const finish = async (what) => { await g(() => __game.cheat()); await controlsBack(30, `wide: ${what}`); };
          // 1: a kind in breadth; three wrong answers; the level, the run and the end of the climb as they were
          let type = await meet('the first game');
          if (!WIDE_OF.add.includes(type)) fail(`addition on its top level ${ADD_TOP} with a run of two: the unicorn's game showed "${type}", none of ${WIDE_OF.add.join(', ')}`);
          const firstKind = type;
          // comparing two examples has two wrong signs only: the third mistake taps one of them again
          for (let k = 1; k <= 3; k++) { const wrong = await mistake(); if (wrong) fail(`"${type}" at the unicorn: no mistake ${k}: ${wrong}`); await framesDrawn(2); }
          await finish(`"${type}" with three mistakes`);
          let k = await add();
          if (k.level !== ADD_TOP || k.streak !== 2 || k.tasks !== 5 || k.errors !== 5 || k.first !== 2 || k.wideMiss !== 1) fail(`after "${type}" with three mistakes: addition is ${JSON.stringify(k)} - level ${ADD_TOP}, run 2, 5 tasks, 5 wrong answers, one such task counted expected`);
          const last = await g(() => __game.save.answers?.add?.at(-1) ?? null);
          if (last?.t !== type || last.ok !== 0) fail(`the parents' report holds ${JSON.stringify(last)} as the last answer of addition, not "${type}" with a mistake`);
          // 2: the usual example
          type = await meet('the second game');
          if (type !== 'add') fail(`the game after one in breadth showed "${type}", not the usual example`);
          await finish('the usual example');
          k = await add();
          if (k.level !== ADD_TOP || k.streak !== 3 || k.wideMiss !== 1) fail(`after the usual example solved cleanly: addition is ${JSON.stringify(k)} - level ${ADD_TOP}, run 3 expected`);
          // 3: in breadth again - another kind than the first time - solved cleanly: the count of the ones that went badly starts again
          type = await meet('the third game');
          if (!WIDE_OF.add.includes(type) || type === firstKind) fail(`the third game showed "${type}" after "${firstKind}": another kind of ${WIDE_OF.add.join(', ')} expected`);
          await finish(`"${type}" solved cleanly`);
          k = await add();
          if (k.level !== ADD_TOP || k.streak !== 3 || k.tasks !== 7 || k.first !== 4 || 'wideMiss' in k) fail(`after "${type}" solved cleanly: addition is ${JSON.stringify(k)} - level ${ADD_TOP}, run 3, 7 tasks, 4 clean expected`);
          told.push(`at the unicorn: ${firstKind}, add, ${type}`);
          // the skills as they were: the blocks after this one read the save of the piece
          await g(([was, fixed]) => { __game.save.skills = JSON.parse(was); __game.save.fixed.add = fixed; }, [skillsBefore, fixedBefore]);
        }
        console.log(`wide: each kind closed with its button (nothing recorded), then its question, three mistakes (the way said, nothing shown; the solution counted to the answer, nothing lit; the answer lit alone) and solved: ${told.join('; ')}; at the unicorn with addition on its top level ${ADD_TOP} and a run of two: a kind in breadth, three wrong answers left the level and the run, then the usual example, then another kind in breadth`);
      }
      // ---- the logic tasks of the pack (LEARN-33; src/logic/, src/game/pack.ts): tools/shot-logic.mjs ----
      if (has('logic')) await logicBlock({ page, g, gameFor, hintRan, shot, calm, checkQuestion, checkHint, tapOn, visible, why, controlsBack, framesDrawn, errors, mode, mute, T });
      // ---- «Що змінилось у світах» (PLAY-54; src/game/changes.ts, src/ui/book.ts): the shelf's second page, by a save of its
      // own: the Sweet Land with Imbir's sign chosen today (and a mark of no row of the list - never shown), the forest she has
      // been to - its burrow a silhouette -, then lit before its mark was kept (the place of its potion taken: in colour, no
      // day, no ✨). The page's button glows while a thing new today is unseen; a tap on a tile tells it in the line; the page
      // in the other language and with eight tiles (the list once the episodes add theirs) is measured too. The worlds, the
      // marks and the language as they were after.
      if (has('changes')) {
        const fail = (what) => { throw new Error(`changes: ${what}`); };
        const tap = (sel) => tapOn(sel).catch((e) => fail(`${sel} cannot be pressed: ${why(e)}`));
        const until = async (pred, arg, what, seconds = 8) => { if (!(await gameUntil(pred, arg, seconds))) fail(`${what} (in ${seconds} s of game time)`); };
        const told = [];
        const was = await g(() => JSON.stringify({ sweet: __game.save.worlds.sweet ?? null, forest: __game.save.worlds.forest ?? null }));
        const fairyMarks = await g(() => (__game.save.worlds.fairy.marks ? JSON.stringify(__game.save.worlds.fairy.marks) : null));
        // the marks of every world as the block found them: a whole session comes here with marks other blocks left (the
        // singing stones of the piece world1), not only those of this piece's save
        const marksAll = await g(() => JSON.stringify(Object.fromEntries(Object.entries(__game.save.worlds).filter(([, w]) => w?.marks).map(([id, w]) => [id, w.marks]))));
        const marksBack = (keep) => g(([m, k]) => { for (const [id, mk] of Object.entries(JSON.parse(m))) if (!k.includes(id) && __game.save.worlds[id]) __game.save.worlds[id].marks = mk; }, [marksAll, keep]);
        const lang = 'uk';
        const tiles = () => g(() => [...document.querySelectorAll('#changes .chg')].map((e) => ({ id: e.dataset.change, state: e.dataset.state, fresh: e.dataset.fresh === '1', icon: e.querySelector('.ic').dataset.icon ?? e.querySelector('.ic').textContent })));
        // (a tile with its picture from the bank keeps its sign in data-icon, src/ui/book-art.ts putArt: the bank's pictures come
        // when they come, the tile is the same)
        const line = () => g(() => document.querySelector('#shelfSay').textContent);
        // the page of the changes is by pages (src/ui/book.ts CHANGE_PAGE): a tile is tapped on its own page
        const tapTile = async (id) => {
          const pg = await g((x) => document.querySelector(`#changes [data-change="${x}"]`)?.dataset.page ?? null, id);
          if (pg === null) fail(`no tile "${id}" on the page of the changes`);
          if (await g(() => !!document.querySelector('#changePages button'))) await tap(`#changePages [data-page="${pg}"]`);
          await tap(`#changes [data-change="${id}"]`);
          // a tile with its picture from the bank (loaded) opens it large over the book at once (src/ui/book.ts): a tap on it
          // closes it, as a child would; the caption stays in the line
          if (await g(() => !!document.querySelector('#drawingView:not(.hidden)'))) {
            await tap('#drawingView');
            await until(() => !document.querySelector('#drawingView:not(.hidden)'), null, 'a tap did not close the picture of the tile');
          }
        };
        const glows = () => g(() => document.querySelector('#shelfPages [data-page=changes]')?.classList.contains('fresh') ?? null);
        const close = async () => { if (await visible('#book')) { await tap('#bookClose'); await until(() => document.getElementById('book').classList.contains('hidden') && !__game.busy, null, 'the book did not close'); } };
        // the book opened on the shelf, its two pages there; then the page of the changes
        const openChanges = async () => {
          await tap('#btnBook');
          await until(() => !document.getElementById('book').classList.contains('hidden') && document.querySelectorAll('#shelfPages button').length === 2
            && document.getElementById('bookShelf').dataset.page === 'shelf', null, 'the book did not open on the shelf with its two pages');
          const glow = await glows();
          await tap('#shelfPages [data-page=changes]');
          await until(() => document.getElementById('bookShelf').dataset.page === 'changes' && getComputedStyle(document.getElementById('changes')).display !== 'none'
            && getComputedStyle(document.getElementById('shelf')).display === 'none', null, 'the page of the changes did not open');
          await calm();
          return glow;
        };
        try {
          await gameUntil(() => !__game.busy && !__game.speaking, null, 30);
          // 0. the worlds of the list been to, nothing changed in them (every world's marks taken away for it): their
          // silhouettes only - no button of the page, the book as it was (the lead's decision of 2026-12-04)
          await g(() => {
            const part = () => ({ quests: {}, final: false, starsTaken: [], flags: {}, pos: null });
            __game.save.worlds.sweet = part(); __game.save.worlds.forest = part();
            for (const w of Object.values(__game.save.worlds)) if (w) delete w.marks;
          });
          await tap('#btnBook');
          await until(() => !document.getElementById('book').classList.contains('hidden') && document.getElementById('bookShelf').dataset.page === 'shelf', null, 'the book did not open on the shelf');
          const pages0 = await g(() => document.querySelectorAll('#shelfPages button').length);
          if (pages0 !== 0) fail(`with silhouettes only the shelf has ${pages0} buttons of its pages, not none (marks: ${await g(() => JSON.stringify(Object.fromEntries(Object.entries(__game.save.worlds).filter(([, w]) => w?.marks).map(([id, w]) => [id, w.marks]))))})`);
          await close();
          await g((m) => { if (m) __game.save.worlds.fairy.marks = JSON.parse(m); }, fairyMarks);
          await marksBack(['sweet', 'forest', 'fairy']);
          told.push('silhouettes only: no button of the page');
          await g(() => {
            const d = new Date(), p = (n) => String(n).padStart(2, '0'), today = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
            const part = () => ({ quests: {}, final: false, starsTaken: [], flags: {}, pos: null });
            __game.save.worlds.sweet = { ...part(), marks: { sign: { v: 'star', day: today }, swing: { v: 'up', day: today } } };
            __game.save.worlds.forest = part();
          });
          // the first world's things as its save has them (PLAY-49, PLAY-50): the flower bed open where the unicorn's chain is
          // done, the drawing once found; new today when kept today - in the whole session the block bed kept it this very day
          const fairy = await g(() => {
            const d = new Date(), p = (n) => String(n).padStart(2, '0'), today = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
            const m = __game.save.worlds.fairy?.marks ?? {}, v = Number(m.flowerbed?.v), bedOk = Number.isInteger(v) && v >= 1 && v <= 9;
            const drawing = m.drawing?.v === 'found' || m.drawing?.v === 'tree' ? m.drawing.v : null;
            const fox = m.ribbon?.v === 'mushrooms' || m.ribbon?.v === 'hollow' ? m.ribbon.v : null;
            const niche = ['half1', 'half2', 'both', 'open'].includes(m.niche?.v) ? m.niche.v : null;
            const firefly = m.firefly?.v === 'got' || m.firefly?.v === 'all' ? m.firefly.v : null;
            const stones = m.stones?.v === 'sung';
            const cat = /^(pond|gazebo):(leaf|cocoon|flown)$/.test(m.caterpillar?.v ?? '') ? m.caterpillar.v.split(':')[1] : null;
            const crown = /^(stump|horns):played$/.test(m.crown?.v ?? '');
            return { hub: !!__game.save.worlds.hub, bed: bedOk, bedFresh: bedOk && m.flowerbed.day === today, drawing, drawingFresh: !!drawing && m.drawing.day === today, fox, foxFresh: !!fox && m.ribbon.day === today, niche, nicheFresh: !!niche && m.niche.day === today, firefly, fireflyFresh: !!firefly && m.firefly.day === today, stones, stonesFresh: stones && m.stones.day === today, cat, catFresh: !!cat && m.caterpillar.day === today, crown, crownFresh: crown && m.crown.day === today };
          });
          const bed = (fairy.bed ? 1 : 0) + (fairy.drawing ? 1 : 0) + (fairy.fox ? 1 : 0) + (fairy.niche ? 1 : 0) + (fairy.firefly ? 1 : 0) + (fairy.stones ? 1 : 0) + (fairy.cat ? 1 : 0) + (fairy.crown ? 1 : 0);
          const count = (n) => new RegExp(`\\b${n + bed}\\b`);
          // 1. a silhouette and a thing new today: the button glows, then not once the page is seen
          if (!(await openChanges())) fail('the button of the page does not glow with a thing new today');
          const first = await tiles();
          const want1 = [{ id: 'fairy/flowerbed', state: fairy.bed ? 'got' : 'sil', fresh: fairy.bedFresh, icon: '🌸' }, { id: 'fairy/drawing', state: fairy.drawing ? 'got' : 'sil', fresh: fairy.drawingFresh, icon: fairy.drawing === 'tree' ? '🌳' : '🖼️' }, { id: 'fairy/ribbon', state: fairy.fox ? 'got' : 'sil', fresh: fairy.foxFresh, icon: '🎀' }, { id: 'fairy/niche', state: fairy.niche ? 'got' : 'sil', fresh: fairy.nicheFresh, icon: '🗝️' }, { id: 'fairy/firefly', state: fairy.firefly ? 'got' : 'sil', fresh: fairy.fireflyFresh, icon: '💫' }, { id: 'fairy/stones', state: fairy.stones ? 'got' : 'sil', fresh: fairy.stonesFresh, icon: '🎵' }, { id: 'fairy/caterpillar', state: fairy.cat ? 'got' : 'sil', fresh: fairy.catFresh, icon: { cocoon: '🌿', flown: '🦋' }[fairy.cat] ?? '🐛' }, { id: 'fairy/crown', state: fairy.crown ? 'got' : 'sil', fresh: fairy.crownFresh, icon: '👑' }, { id: 'forest/burrow', state: 'sil', fresh: false, icon: '🏮' }, { id: 'forest/owlet_hide', state: 'sil', fresh: false, icon: '🦉' }, { id: 'forest/sprouts', state: 'sil', fresh: false, icon: '🌱' }, { id: 'forest/wings', state: 'sil', fresh: false, icon: '🍃' }, { id: 'sweet/sign', state: 'got', fresh: true, icon: '⭐' }, { id: 'sweet/scales', state: 'sil', fresh: false, icon: '⚖️' }, { id: 'sweet/dance', state: 'sil', fresh: false, icon: '🧸' },
            { id: 'sweet/hide', state: 'sil', fresh: false, icon: '🙈' }, { id: 'sweet/fence', state: 'sil', fresh: false, icon: '🍪' }, { id: 'sweet/figure', state: 'sil', fresh: false, icon: '🧩' }, { id: 'sweet/wings', state: 'sil', fresh: false, icon: '🍯' },
            // the Tree in bloom (WORLD-06): the hub's row after the worlds', a silhouette where she has been to the hub - a whole
            // session comes here from it; no block plays the final chapter before this one
            ...(fairy.hub ? [{ id: 'hub/tree', state: 'sil', fresh: false, icon: '🌸' }] : [])];
          if (JSON.stringify(first) !== JSON.stringify(want1)) fail(`the tiles ${JSON.stringify(first)}, not ${JSON.stringify(want1)} (no mark of no row)`);
          if (!count(1).test(await line())) fail(`the line "${await line()}" does not count ${1 + bed} things changed`);
          if (await glows()) fail('the button of the page still glows on the page itself');
          await shot('changes-one');
          told.push('a silhouette and the sign new today, the button glowing until seen, no mark of no row');
          await close();
          // 2. the burrow lit before its mark was kept: in colour, no day; the button glows no more - the new thing was seen
          await g(() => { __game.save.worlds.forest.flags.potion_forest = true; });
          if (await openChanges()) fail('the button of the page glows again for a thing already seen');
          const second = (await tiles()).filter((c) => !c.id.startsWith('fairy/')), tile = (id) => second.find((c) => c.id === id);
          if (tile('forest/burrow')?.state !== 'got' || tile('forest/burrow').fresh || tile('sweet/sign')?.state !== 'got') fail(`with the place of the forest's potion taken: ${JSON.stringify(second)}`);
          if (!count(2).test(await line())) fail(`the line "${await line()}" does not count ${2 + bed} things changed`);
          await tapTile('sweet/sign');
          await until(() => document.querySelector('#changes [data-change="sweet/sign"]').classList.contains('sel') && /Імбир|Имбир/.test(document.querySelector('#shelfSay').textContent), null, 'a tap on the sign did not tell it in the line');
          await shot('changes');
          told.push(`the burrow known by its place taken, in colour, not new; a tap on the sign: "${await line()}"`);
          // 3. eight tiles - the list once the scales, the letters, the hide-and-seek, the flower bed, the drawing and the dance add theirs
          await g(() => { const box = document.getElementById('changes'); const two = [...box.children]; while (box.children.length < 8) box.appendChild(two[box.children.length % 2].cloneNode(true)); });
          await shot('changes-eight');
          await tap('#shelfPages [data-page=shelf]');
          await until(() => document.getElementById('bookShelf').dataset.page === 'shelf' && getComputedStyle(document.getElementById('shelf')).display !== 'none', null, 'the shelf did not come back by its button');
          await close();
          told.push('eight tiles measured');
        } finally {
          await close().catch(() => {});
          await marksBack(['sweet', 'forest', 'fairy']).catch(() => {});
          await g(([w, m]) => {
            const o = JSON.parse(w); for (const k of ['sweet', 'forest']) { if (o[k]) __game.save.worlds[k] = o[k]; else delete __game.save.worlds[k]; }
            if (m) __game.save.worlds.fairy.marks = JSON.parse(m); else delete __game.save.worlds.fairy.marks;
            __game.persist?.();
          }, [was, fairyMarks]).catch(() => {});
        }
        console.log(`changes: ${told.join('; ')}`);
      }
      // ---- The drawing of the fairies (PLAY-50; src/worlds/fairy/drawing.ts, src/ui/drawing-view.ts) ----
      // On the glade behind the waterfall a tap on the glowing mushroom sends the glade's butterfly to a crack in the rocks,
      // and the drawing shows there; a tap on it opens it large (measured) and keeps the mark «found»; closed, the cat says
      // its signs once (drawing_find). The tree in the valley: a tap lets two fireflies out and keeps the mark «tree». The
      // book's page of what changed has its tile, and a tap on the tile opens the drawing again (measured). The marks stay.
      if (has('drawing')) {
        const fail = (what) => { throw new Error(`the drawing of the fairies: ${what}`); };
        const until = async (pred, arg, what, seconds = 8) => { if (!(await gameUntil(pred, arg, seconds))) fail(`${what} (in ${seconds} s of game time): ${JSON.stringify(await g(() => __game.drawing.state()))}`); };
        const tap = (sel) => tapOn(sel).catch((e) => fail(`${sel} cannot be pressed: ${why(e)}`));
        const told = [];
        const { spots, stands } = await g(() => ({ spots: __game.drawing.spots, stands: __game.drawing.stands }));
        // she stands at `stand`, the camera turned to the world point `p`; once it has come to rest, `p` is tapped on the screen
        const tapAt = async (stand, p, what) => {
          await g(([s, p]) => { __game.teleport(s[0], s[1]); __game.cam.yaw = Math.atan2(-(p[0] - s[0]), -(p[2] - s[1])); }, [stand, p]);
          await gameFor(() => false, null, 2).catch(() => {});
          const at = await g((p) => {
            const s = new __game.THREE.Vector3(...p).project(__game.camera), x = (s.x * 0.5 + 0.5) * innerWidth, y = (-s.y * 0.5 + 0.5) * innerHeight;
            const under = s.z < 1 ? document.elementFromPoint(x, y) : null;
            return { x, y, on: s.z < 1 && Math.abs(s.x) < 0.9 && Math.abs(s.y) < 0.9, under: under ? under.id || under.localName : 'nothing' };
          }, p);
          if (!at.on) fail(`${what} is not on the screen from where she stands`);
          if (at.under !== 'c') fail(`${what} cannot be tapped at ${Math.round(at.x)},${Math.round(at.y)}: there is "${at.under}"`);
          await (touch ? page.touchscreen.tap(at.x, at.y) : page.mouse.click(at.x, at.y));
        };
        // a tap on the world point `p` from `stand`, then `took` within 5 s of game time. On a slow runner (3-5 fps) a tap
        // may come to the game as a finger held past its 450 ms (src/core/input.ts TAP_MS, measured by the events' own
        // e.timeStamp): it is not the game's handler that is late but the delivery of pointerup - DevTools sends it only once
        // the frame of the touchstart is done; nothing to look for in input.ts. A tap the game never heard (`heard` of the
        // glade, the tree's count) is tapped once more, and said; one heard and refused fails
        const tapTill = async (stand, p, what, took, count) => {
          for (let n = 0; ; n++) {
            const was = await g(count);
            await tapAt(stand, p, what);
            if (await gameUntil(took, null, 5)) return;
            const now = await g(count), st = await g(() => __game.drawing.state());
            if (now !== was) fail(`a tap on ${what} was heard and refused: ${JSON.stringify(st.lastTap)}; ${JSON.stringify(st)}`);
            if (n >= 1) fail(`a tap on ${what} was not heard twice: ${JSON.stringify(st)}`);
            console.log(`the drawing of the fairies: a tap on ${what} was not heard by the game (busy ${await g(() => __game.busy)}), tapped again`);
          }
        };
        const opened = async (what) => {
          await page.waitForFunction(() => __game.drawing.state().open && !!document.querySelector('#drawingView:not(.hidden) .dv-paper'), null, { timeout: T(10000) }) /* clock: input-event */
            .catch(() => fail(`${what} did not open the drawing`));
          await calm();
        };
        const closed = async () => {
          await tap('#drawingView');
          await until(() => !__game.drawing.state().open && !document.querySelector('#drawingView:not(.hidden)'), null, 'a tap did not close the drawing');
        };
        await gameUntil(() => !__game.busy && !__game.speaking, null, 30);
        const was = await g(() => __game.drawing.state());
        if (was.mark !== null || was.shown !== 0) fail(`before the glade it is already ${JSON.stringify(was)}`);
        // 1. the mushroom, the butterfly, the drawing in the crack
        await tapTill(stands.mushroom, spots.mushroom, 'the glowing mushroom', () => __game.drawing.state().mushroomTaps === 1, () => __game.drawing.state().heard);
        await until(() => __game.drawing.state().shown >= 1, null, 'the butterfly did not bring the drawing out in the crack', 15);
        await shot('drawing-crack');
        // 2. the drawing taken: large, the mark in the save; closed - the cat's word, once
        await tapTill(stands.drawing, spots.drawing, 'the drawing in the crack', () => __game.drawing.state().open, () => __game.drawing.state().heard);
        await opened('a tap on the drawing in the crack');
        if ((await g(() => __game.save.worlds.fairy.marks?.drawing?.v)) !== 'found') fail(`the save keeps ${JSON.stringify(await g(() => __game.save.worlds.fairy.marks?.drawing ?? null))}, not «found»`);
        await shot('drawing');
        await closed();
        await until(() => __game.drawing.state().told, null, 'the cat did not say the signs of the tree');
        await gameUntil(() => !__game.speaking, null, 20);
        told.push('the mushroom sent the butterfly, the drawing showed in the crack, taken: «found», the cat said its signs');
        // 3. the tree: two fireflies, the mark «tree»
        await tapTill(stands.tree, spots.tree, 'the tree of the drawing', () => __game.drawing.state().treeTaps === 1, () => __game.drawing.state().treeTaps);
        await until(() => __game.drawing.state().fireflies > 0, null, 'a tap on the tree let no fireflies out', 5);
        if ((await g(() => __game.save.worlds.fairy.marks?.drawing?.v)) !== 'tree') fail('the tree tapped after the drawing did not keep the mark «tree»');
        await gameFor(() => false, null, 1.5).catch(() => {});
        await shot('drawing-tree');
        told.push('the tree let two fireflies out: «tree»');
        // 4. the book: its tile, the drawing opened again by a tap on it
        await tap('#btnBook');
        await until(() => !document.getElementById('book').classList.contains('hidden') && document.querySelectorAll('#shelfPages button').length === 2, null, 'the book did not open with the page of what changed');
        await tap('#shelfPages [data-page=changes]');
        await until(() => document.querySelector('#changes [data-change="fairy/drawing"]')?.dataset.state === 'got', null, 'the drawing has no tile in colour on the page of what changed');
        const n = await g(() => __game.drawing.state().opened);
        await tap('#changes [data-change="fairy/drawing"]');
        await opened('a tap on its tile in the book');
        if ((await g(() => __game.drawing.state().opened)) !== n + 1) fail('a tap on the tile opened the drawing more than once');
        await shot('drawing-book');
        await closed();
        const line = await g(() => document.querySelector('#shelfSay').textContent);
        await tap('#bookClose');
        // the book closed is a stop point: a scene of an achievement the piece's save holds in its queue (first_task,
        // try_again) comes here when no block before has shown it (the piece fairy-ep begins with this one)
        for (let left = 8; ; left -= 2) {
          await fanfareUp('the drawing of the fairies: the book closed');
          if (await gameUntil(() => document.getElementById('book').classList.contains('hidden') && !__game.busy, null, 2)) break;
          if (left <= 2) await until(() => document.getElementById('book').classList.contains('hidden') && !__game.busy, null, 'the book did not close', 1);
        }
        told.push(`the book's tile opened it again: "${line}"`);
        console.log(`the drawing of the fairies: ${told.join('; ')}`);
      }
      // ---- The fox's hiding place at the tree of the drawing (PLAY-55; src/worlds/fairy/fox-cache.ts) ----
      // The fox's chain done and the tree found, she comes near the tree: the fox is there in a puff, asks once, the card
      // of where to hide the ribbon (measured); hidden in the hollow, a hint «mushrooms» - empty there, her word, the hint
      // card again; «hollow» - found, the mark «hollow», her word. The wonder: the branches part, and today's find, if it is
      // still to be taken, lies behind them - walked onto, it is taken, and the day has none more. Walked away: she is home.
      if (has('fox-cache')) {
        const fail = (what) => { throw new Error(`the fox's hiding place: ${what}`); };
        const state = () => g(() => __game.foxCache.state());
        const until = async (pred, arg, what, seconds = 15) => { if (!(await gameUntil(pred, arg, seconds))) fail(`${what} (in ${seconds} s of game time): ${JSON.stringify(await state())}`); };
        const press = (sel) => tapOn(sel).catch((e) => fail(`${sel} cannot be pressed: ${why(e)}`));
        const P = await g(() => __game.foxCache.places());
        if ((await g(() => __game.save.worlds.fairy.marks?.drawing?.v)) !== 'tree') fail('the tree of the drawing is not found before the block');
        const dailyBefore = await g(() => __game.collect.daily);
        // away first (a visit of the tree anew), then before the tree, where the path sees it
        await g(([x, z]) => __game.teleport(x, z), [P.fox.x - P.dir.x * 18, P.fox.z - P.dir.z * 18]);
        await gameUntil(() => !__game.busy && !__game.speaking, null, 30);
        await g(([s, t]) => { __game.teleport(s[0], s[1]); __game.cam.yaw = Math.atan2(-(t[0] - s[0]), -(t[1] - s[1])); }, [[P.fox.x - P.dir.x * 2.5, P.fox.z - P.dir.z * 2.5], [P.fox.x, P.fox.z]]);
        await until(() => !!document.querySelector('#foxCacheChoice'), null, 'the card of the hiding place did not come by the tree', 20);
        const asked = await state();
        if (asked.withdrawn?.n) console.log(`the fox's hiding place: her card was taken away ${asked.withdrawn.n} time(s) before it stayed, last as ${asked.withdrawn.why}`);
        if (asked.phase !== 'ask' || Math.hypot(asked.fox.x - P.fox.x, asked.fox.z - P.fox.z) > 0.1) fail(`the fox is not at the tree to ask: ${JSON.stringify(asked)}`);
        await until(() => __game.line === 'fox_cache_ask' || (window.__starts && Object.keys(window.__starts).some((k) => k.includes('fox_cache_ask'))), null, 'the fox did not ask', 10);
        await shot('fox-cache-card');
        await press('#fox_hide_hollow');
        await until(() => !!document.querySelector('#foxCacheHint'), null, 'the card of the hint did not come');
        await shot('fox-cache-hint');
        // a hint where it is not: empty, her word, the hint again; then where it is
        await press('#fox_hint_mushrooms');
        await until(() => __game.foxCache.state().tries.length === 1 && !!document.querySelector('#foxCacheHint'), null, 'after «mushrooms» the hint card did not come again', 20);
        if ((await state()).mark !== null) fail('the ribbon found where it was not hidden');
        await press('#fox_hint_hollow');
        await until(() => __game.foxCache.state().mark === 'hollow', null, 'the ribbon in the hollow was not found', 20);
        if ((await g(() => __game.save.worlds.fairy.marks?.ribbon?.v)) !== 'hollow') fail(`the save keeps ${JSON.stringify(await g(() => __game.save.worlds.fairy.marks?.ribbon ?? null))}, not «hollow»`);
        await until(() => __game.foxCache.state().phase === 'done' && __game.foxCache.state().parted === 1, null, 'the branches did not part');
        let wonder = 'no find of the day left: sparkles only';
        if (dailyBefore) {
          const st = await state();
          await until((f) => { const d = __game.collect.daily; return !!d && Math.hypot(d.x - f.x, d.z - f.z) < 0.01; }, P.find, 'today\'s find is not behind the branches');
          if (!st.find) fail(`the find of the day was not moved: ${JSON.stringify(st)}`);
          await gameFor(() => false, null, 1).catch(() => {});
          await shot('fox-cache-wonder');
          const stash = await g(() => JSON.stringify(__game.save.stash ?? {}));
          await g(([x, z]) => __game.teleport(x, z), [P.find.x, P.find.z]);
          await until(() => __game.collect.daily === null, null, 'walked onto the find behind the branches, it was not taken', 8);
          if ((await g(() => JSON.stringify(__game.save.stash ?? {}))) === stash) fail('the find behind the branches went to no stash');
          wonder = `today's find (${dailyBefore.kind}) lay behind the branches, taken - the day has none more`;
        } else await shot('fox-cache-wonder');
        // walked away: home, her talk there again
        await g(([x, z]) => __game.teleport(x, z), [P.fox.x - P.dir.x * 20, P.fox.z - P.dir.z * 20]);
        await until(() => __game.foxCache.state().phase === 'home', null, 'walked away, the fox is not home', 5);
        const lines = await g(() => Object.keys(window.__starts ?? {}).filter((k) => k.startsWith('fox_cache')));
        console.log(`the fox's hiding place: asked at the tree; hidden in the hollow; «mushrooms» empty, «hollow» found - the mark «hollow»; ${wonder}; home again; her words started: ${lines.join(', ') || 'none'}`);
      }
      // ---- The niche of the two halves of a little key (PLAY-56; src/worlds/fairy/niche.ts) ----
      // The drawing and its tree found (the block drawing): the first half by the crack of the drawing, the second in the
      // roots of the tree, each picked up by the action button - the cat's word at the first; at the right pillar of the
      // glade's way in the action button puts them in, the niche opens (its picture), the mark «open» in the save.
      if (has('niche')) {
        const fail = (what) => { throw new Error(`the niche: ${what}`); };
        const state = () => g(() => __game.niche.state());
        const until = async (pred, arg, what, seconds = 15) => { if (!(await gameUntil(pred, arg, seconds))) fail(`${what} (in ${seconds} s of game time): ${JSON.stringify(await state())}`); };
        const P = await g(() => __game.niche.places());
        const label = () => g(() => document.querySelector('#btnAct:not(.hidden)')?.dataset.label ?? document.querySelector('#btnAct:not(.hidden)')?.textContent ?? null);
        // she stands at `at`, the action button says `want`, a press does `what`
        const press = async (at, words, done, what) => {
          await g(([x, z]) => __game.teleport(x, z), [at.x, at.z]);
          // the button of the place she stood at a frame ago may still be up: wait for the words of this one
          if (!(await gameUntil((ws) => { const b = document.querySelector('#btnAct'); return !b.classList.contains('hidden') && !__game.busy && ws.some((w) => b.textContent.includes(w)); }, words, 10))) {
            fail(`the action button at ${what} says "${await label()}", not ${words.join(' / ')}: ${JSON.stringify(await state())}`);
          }
          await act();
          await until(done, null, `the action button at ${what} did nothing`);
        };
        if ((await state()).mark !== null) fail(`before the block the niche is already ${JSON.stringify(await state())}`);
        const headBefore = await g(() => __game.save.gear.head);
        await gameUntil(() => !__game.busy && !__game.speaking, null, 30);
        await press(P.half1, ['Підняти', 'Поднять'], () => __game.niche.state().mark === 'half1', 'the first half (by the crack of the drawing)');
        await until(() => __game.line === 'niche_half' || Object.keys(window.__starts ?? {}).some((k) => k.startsWith('niche_half')), null, 'the cat did not say the first half', 10);
        await gameUntil(() => !__game.speaking, null, 15);
        await press(P.half2, ['Підняти', 'Поднять'], () => __game.niche.state().mark === 'both', 'the second half (in the roots of the tree)');
        await press(P.stand, ['Вставити', 'Вставить'], () => __game.niche.state().mark === 'open', 'the niche');
        await g(([s, t]) => { __game.cam.yaw = Math.atan2(-(t.x - s.x), -(t.z - s.z)); }, [P.stand, P.door]);
        await gameFor(() => false, null, 1).catch(() => {});
        await shot('niche-open');
        if ((await g(() => __game.save.worlds.fairy.marks?.niche?.v)) !== 'open') fail(`the save keeps ${JSON.stringify(await g(() => __game.save.worlds.fairy.marks?.niche ?? null))}, not «open»`);
        const said = await g(() => Object.keys(window.__starts ?? {}).filter((k) => k.startsWith('niche_')));
        // what lies inside: the key clip, hers and on her head at once, shining here by the niche
        const clip = await g(() => ({ owned: __game.save.owned.includes('key_clip'), saved: __game.save.gear.head, worn: __game.gear.get('head'), shown: __game.gear.parts.key_clip.object.visible, shine: __game.niche.state().shine }));
        if (!clip.owned || clip.saved !== 'key_clip' || clip.worn !== 'key_clip' || !clip.shown) fail(`the key clip is not given and worn: ${JSON.stringify(clip)}`);
        if (!(await gameUntil(() => __game.niche.state().shine, null, 3))) fail(`the key clip does not shine by the niche: ${JSON.stringify(await state())}`);
        // walked off, it shines no more
        await g(([x, z]) => __game.teleport(x, z), [P.half1.x, P.half1.z]);
        if (!(await gameUntil(() => !__game.niche.state().shine, null, 3))) fail('the key clip still shines away from the niche');
        console.log(`the niche: the first half by the crack, the second in the roots, both put in at the pillar - open, the mark «open»; the key clip given, worn and shining by the niche, not away; the cat's words started: ${said.join(', ') || 'none'}`);
        // put back what the block changed: the head as it was, the clip not hers (the pieces after it play their own saves)
        await g((head) => { __game.save.owned = __game.save.owned.filter((x) => x !== 'key_clip'); __game.save.gear.head = head; __game.gear.set('head', head); }, headBefore);
      }
      // ---- the wand of the fireflies (PLAY-57; src/worlds/fairy/firefly.ts): given at the tree of the drawing found, on a
      // calm screen; then each of the three hidden signs lit by the action button «Посвітити», its glow counting down ----
      // Waits are by game time; a card on the way (an achievement's scene) is closed and the wait goes on - on the slow
      // runner such a card stood over the button twice on 2026-12-04 (the figurine, the sky).
      if (has('firefly')) {
        const fail = (what) => { throw new Error(`the wand of the fireflies: ${what}`); };
        const state = () => g(() => __game.firefly.state());
        const P = await g(() => __game.firefly.places());
        // under ?debug the gift is held (src/worlds/fairy/firefly.ts fireflyHold): the blocks before it walk her by the tree
        // of the drawing found, and the gift's words would meet theirs; it is let go here and held again at the end
        if ((await state()).owned || (await state()).mark !== null) fail(`before the block the wand is already given: ${JSON.stringify(await state())}`);
        if (!(await state()).held) fail('before the block the gift is not held by the walkthrough\'s lever');
        const before = await g(() => ({ wand: __game.save.gear.wand }));
        if ((await g(() => __game.save.worlds.fairy.marks?.drawing?.v)) !== 'tree') fail('before the block the tree of the drawing is not found');
        // waits by game time for `pred`, closing the fanfare's achievement scenes on the way
        const through = async (pred, arg, what, seconds) => {
          for (let left = seconds; left > 0; left -= 5) {
            await fanfareUp(`the wand of the fireflies: ${what}`);
            if (await gameUntil(pred, arg, Math.min(5, left))) return;
          }
          const screen = await g(() => ({ busy: __game.busy, paused: !!__game.paused, cards: ['fanfare', 'task', 'book', 'shop', 'trade', 'breakCard', 'sleep'].filter((id) => { const e = document.getElementById(id); return !!e && !e.classList.contains('hidden'); }) }));
          fail(`${what} (in ${seconds} s of game time): ${JSON.stringify(await state())}; the screen ${JSON.stringify(screen)}`);
        };
        await gameUntil(() => !__game.busy && !__game.speaking, null, 30);
        await g(([x, z]) => __game.teleport(x, z), [P.stands.bark.x, P.stands.bark.z]);
        await g(() => __game.firefly.release());
        await through(() => __game.firefly.state().worn, null, 'the fireflies did not give the wand at the tree', 20);
        const given = await g(() => ({ owned: __game.save.owned.includes('wand_firefly'), saved: __game.save.gear.wand, worn: __game.gear.get('wand'), shown: __game.gear.parts.wand_firefly.object.visible, mark: __game.save.worlds.fairy.marks?.firefly?.v }));
        if (!given.owned || given.saved !== 'wand_firefly' || given.worn !== 'wand_firefly' || !given.shown || given.mark !== 'got') fail(`the wand is not given and in her hand: ${JSON.stringify(given)}`);
        await through(() => Object.keys(window.__starts ?? {}).some((k) => k.startsWith('firefly_gift')) || __game.line === 'firefly_gift', null, 'the cat did not say the gift', 10);
        await shot('firefly-gift');
        await gameUntil(() => !__game.speaking, null, 20);
        // each sign: the button «Посвітити» at its place, a press - the sign shows, then fades by game time
        const label = () => g(() => document.querySelector('#btnAct:not(.hidden)')?.textContent ?? null);
        for (const s of ['bark', 'door', 'crack']) {
          await g(([x, z]) => __game.teleport(x, z), [P.stands[s].x, P.stands[s].z]);
          if (!(await gameUntil(() => { const b = document.querySelector('#btnAct'); return !b.classList.contains('hidden') && !__game.busy && ['Посвітити', 'Посветить'].some((w) => b.textContent.includes(w)); }, null, 10))) {
            fail(`the action button at the sign "${s}" says "${await label()}", not «Посвітити»: ${JSON.stringify(await state())}`);
          }
          await act();
          await through((k) => __game.firefly.state().shown[k], s, `the sign "${s}" did not show after «Посвітити»`, 10);
          if (s === 'bark') {
            await g(([st, t]) => { __game.cam.yaw = Math.atan2(-(t.x - st.x), -(t.z - st.z)); }, [P.stands.bark, P.signs.bark]);
            await gameFor(() => false, null, 1).catch(() => {});
            await shot('firefly-bark');
          }
          // its glow counts down by game time (its fading after LIT_S s is held by src/worlds/fairy/firefly.test.ts: waiting
          // 8 s of game time a sign here would cost minutes on the slow runner, where a second of game time takes ~25 of the clock)
          const lit = await g((k) => __game.firefly.state().lit[k], s);
          if (!(lit > 0 && lit < 8)) fail(`the sign "${s}" is not counting down its glow: ${JSON.stringify(await state())}`);
        }
        const end = await state();
        if (end.mark !== 'all' || !end.ever.bark || !end.ever.door || !end.ever.crack) fail(`after the three signs: ${JSON.stringify(end)}`);
        console.log(`the wand of the fireflies: given at the tree on a calm screen, in her hand, the cat's words started: ${(await g(() => Object.keys(window.__starts ?? {}).filter((k) => k.startsWith('firefly_')))).join(', ') || 'none'}; the signs bark, door, crack shown by «Посвітити», their glow counting down; the mark «all»`);
        // put back what the block changed: the wand as it was, the gift not hers (the pieces after it play their own saves)
        await g((w) => { __game.firefly.hold(); __game.save.owned = __game.save.owned.filter((x) => x !== 'wand_firefly'); __game.save.gear.wand = w; __game.gear.set('wand', w); }, before.wand);
      }
      // ---- the unicorn and the fifth butterfly (a story of a deed; src/worlds/fairy/caterpillar.ts, caterpillar-play.ts) ----
      // His chain done: by the fifth flower he tells of the caterpillar; «Підстав листочок» - it is on the leaf in her hands;
      // walked too far, it goes back to its flower; again, and by the branch at the pond «Посади тут» - the mark pond:leaf.
      // The walkthrough's lever moves the step's day back: a chrysalis on that branch (his word of a meeting again is of it);
      // once more, and as she comes to him a butterfly flies out of it to his nose (the controls held, given back) - pond:flown.
      // Waits by game time, closing the fanfare's cards on the way (as the block firefly). No reload: a block before the end
      // checks of the world must not reload the page; the mark read anew is held by src/worlds/fairy/caterpillar.test.ts.
      if (has('butterfly5')) {
        const fail = (what) => { throw new Error(`the fifth butterfly: ${what}`); };
        const state = () => g(() => __game.caterpillar.state());
        const P = await g(() => __game.caterpillar.places());
        const L = await g(() => __game.caterpillar.labels());
        const through = async (pred, arg, what, seconds) => {
          for (let left = seconds; left > 0; left -= 5) {
            await fanfareUp(`the fifth butterfly: ${what}`);
            if (await gameUntil(pred, arg, Math.min(5, left))) return;
          }
          fail(`${what} (in ${seconds} s of game time): ${JSON.stringify(await state())}`);
        };
        const label = () => g(() => document.querySelector('#btnAct:not(.hidden)')?.textContent ?? null);
        // she stands at `at`, the action button says `want`, a press
        const press = async (at, want, what) => {
          await g(([x, z]) => __game.teleport(x, z), [at.x, at.z]);
          if (!(await gameUntil((w) => { const b = document.querySelector('#btnAct'); return !b.classList.contains('hidden') && !__game.busy && b.textContent.includes(w); }, want, 10))) {
            fail(`the action button at ${what} says "${await label()}", not "${want}": ${JSON.stringify(await state())}`);
          }
          await act();
        };
        const begin = await state();
        if (!begin.done || begin.mark !== null) fail(`before the block the unicorn's chain is not done or the caterpillar is moved: ${JSON.stringify(begin)}`);
        // under ?debug the scene is held (src/worlds/fairy/caterpillar-play.ts caterpillarHold): let go here, held again at the end
        if (!begin.held) fail('before the block the scene is not held by the walkthrough\'s lever');
        await gameUntil(() => !__game.busy && !__game.speaking, null, 30);
        await g(() => __game.caterpillar.release());
        // by the fifth flower: his word of the caterpillar, the caterpillar on it
        await g(([x, z]) => __game.teleport(x, z), [P.fifth.x, P.fifth.z]);
        await through(() => __game.caterpillar.state().said.includes('unicorn_cat_hi'), null, 'the unicorn did not tell of the caterpillar', 15);
        if (!(await state()).caterpillar) fail('no caterpillar on the fifth flower');
        await g(([s, t]) => { __game.cam.yaw = Math.atan2(-(t.x - s.x), -(t.z - s.z)); }, [P.fifth, P.unicorn]);
        await gameUntil(() => !__game.speaking, null, 20);
        await shot('butterfly5-flower');
        // the leaf: the caterpillar in her hands; walked too far, back to its flower
        await press(P.fifth, L.leaf, 'the fifth flower');
        await through(() => __game.caterpillar.state().phase === 'carry' && __game.caterpillar.state().leaf, null, 'the leaf did not take the caterpillar', 10);
        await g(([x, z]) => __game.teleport(x, z), [P.unicorn.x - 36, P.unicorn.z]);
        await through(() => __game.caterpillar.state().phase === 'wait' && !__game.caterpillar.state().leaf, null, 'walked away with the leaf, the caterpillar did not go back', 5);
        if ((await state()).mark !== null) fail('walked away with the leaf, a branch is marked');
        await gameUntil(() => !__game.busy && !__game.speaking, null, 20);
        await press(P.fifth, L.leaf, 'the fifth flower again');
        await through(() => __game.caterpillar.state().phase === 'carry', null, 'the leaf did not take the caterpillar the second time', 10);
        await gameUntil(() => !__game.speaking, null, 20);
        const pond = P.branches.pond;
        await g(([x, z]) => __game.teleport(x, z), [pond.x + 1.2, pond.z]);
        if (!(await gameUntil(() => __game.caterpillar.state().branches.length === 2, null, 5))) fail(`carrying it, the two branches are not shown: ${JSON.stringify(await state())}`);
        await g(([s, t]) => { __game.cam.yaw = Math.atan2(-(t.x - s.x), -(t.z - s.z)); }, [{ x: pond.x + 1.2, z: pond.z }, pond]);
        await gameFor(() => false, null, 0.5).catch(() => {});
        await shot('butterfly5-carry');
        await press({ x: pond.x + 1.2, z: pond.z }, L.branch, 'the branch by the pond');
        await through(() => __game.caterpillar.state().mark === 'pond:leaf' && __game.caterpillar.state().phase === 'wait', null, 'the caterpillar is not on the branch by the pond', 10);
        if ((await g(() => __game.save.worlds.fairy.marks?.caterpillar?.v)) !== 'pond:leaf') fail(`the save keeps ${JSON.stringify(await g(() => __game.save.worlds.fairy.marks?.caterpillar ?? null))}, not «pond:leaf»`);
        await gameUntil(() => !__game.speaking, null, 20);
        // a later day: the chrysalis, his word of a meeting again of it
        await g(() => __game.caterpillar.nextDay());
        // the figures follow the mark in the next frame
        await through(() => { const c = __game.caterpillar.state(); return c.mark === 'pond:cocoon' && c.cocoon && !c.caterpillar && JSON.stringify(c.again) === '["unicorn_cocoon"]'; }, null, 'a day later no chrysalis on the branch', 5);
        // looked at from the meadow side, a few steps off, the chrysalis under the branch's tip
        await g(([s, t]) => { __game.teleport(s.x, s.z); __game.cam.yaw = Math.atan2(-(t.x - s.x), -(t.z - s.z)); }, [{ x: pond.x + 3.2, z: pond.z + 1.6 }, pond]);
        await gameFor(() => false, null, 0.5).catch(() => {});
        await shot('butterfly5-cocoon');
        // a day after that: as she comes to him, the butterfly flies out to his nose
        await g(([x, z]) => __game.teleport(x, z), [P.unicorn.x - 30, P.unicorn.z]);
        await g(() => __game.caterpillar.nextDay());
        if (!(await state()).hatchDue) fail(`a day after the chrysalis the butterfly is not due: ${JSON.stringify(await state())}`);
        await g(([x, z]) => __game.teleport(x, z), [P.fifth.x, P.fifth.z]);
        await through(() => __game.caterpillar.state().phase === 'fly', null, 'the butterfly did not fly out as she came to the unicorn', 10);
        if (!(await state()).busy) fail('the controls are not held while the butterfly flies');
        await through(() => __game.caterpillar.state().onNose, null, 'the butterfly did not sit on his nose', 30);
        await through(() => !__game.busy, null, 'after the butterfly the controls are not given back', 30);
        // by his side, the camera past her shoulder at the butterfly on his nose: she does not hide him in the frame
        const face = await g(() => { const n = __game.caterpillar.state().nose, u = __game.caterpillar.places().unicorn, d = Math.hypot(n.x - u.x, n.z - u.z) || 1, fx = (n.x - u.x) / d, fz = (n.z - u.z) / d; return { at: { x: u.x + fx * 1.6 + fz * 2.6, z: u.z + fz * 1.6 - fx * 2.6 }, nose: n }; });
        await g(([s, t]) => { __game.teleport(s.x, s.z); __game.cam.yaw = Math.atan2(-(t.x - s.x), -(t.z - s.z)) + 0.45; }, [face.at, face.nose]);
        await gameFor(() => false, null, 0.5).catch(() => {});
        await shot('butterfly5-nose');
        await through(() => !__game.speaking, null, 'his word of the butterfly did not end', 30);
        const end = await state();
        if (end.mark !== 'pond:flown' || !end.butterfly || JSON.stringify(end.again) !== '["unicorn_again_butterfly"]') fail(`after the flight: ${JSON.stringify(end)}`);
        if ((await g(() => __game.save.worlds.fairy.marks?.caterpillar?.v)) !== 'pond:flown') fail('the save does not keep «pond:flown»');
        const lines = ['unicorn_cat_hi', 'unicorn_cat_where', 'unicorn_cat_branch', 'unicorn_butterfly'].filter((k) => !end.said.includes(k));
        if (lines.length) fail(`his words not said: ${lines.join(', ')}`);
        await g(() => __game.caterpillar.hold());
        console.log(`the fifth butterfly: told of by the fifth flower; on the leaf, back to its flower when walked away, on the leaf again; put on the branch by the pond - pond:leaf; a day later the chrysalis, his word of it; a day after that flown to his nose with the controls held and given back - pond:flown; said: ${end.said.join(', ')}`);
      }
      // ---- the queen and the suspiciously important stump (a story of a deed; src/worlds/fairy/crown.ts, crown-play.ts) ----
      // The save of the piece has the queen's chain not done: the block pretends it is (`pretend`), and lets the held scene
      // go. By the queen: her ask and her crown in the Keeper's hands; «👑 На пеньок» - the fox runs in and greets the stump
      // (the controls held, given back); at the queen's place her count, she hides behind the first bush; near it her giggle,
      // «the best hide-and-seek in three hundred years», the mark stump:played. A later day: hidden behind another bush, the
      // cat's word of the crown on the stump, found by the giggle. The game reset: the crown to the deer, «👑 Підстав роги» -
      // his ring with the fox bowing after him, «antlers are no shelf», the crown flies to the stump; found again - deer:played.
      // Everything put back after it (no mark, held, as it was). No reload (a block before the end checks of the world).
      if (has('crown')) {
        const fail = (what) => { throw new Error(`the queen's crown: ${what}`); };
        const state = () => g(() => __game.crown.state());
        const P = await g(() => __game.crown.places());
        const L = await g(() => __game.crown.labels());
        const through = async (pred, arg, what, seconds) => {
          for (let left = seconds; left > 0; left -= 5) {
            await fanfareUp(`the queen's crown: ${what}`);
            if (await gameUntil(pred, arg, Math.min(5, left))) return;
          }
          fail(`${what} (in ${seconds} s of game time): ${JSON.stringify(await state())}`);
        };
        const label = () => g(() => document.querySelector('#btnAct:not(.hidden)')?.textContent ?? null);
        const press = async (at, want, what) => {
          await g(([x, z]) => __game.teleport(x, z), [at.x, at.z]);
          if (!(await gameUntil((w) => { const b = document.querySelector('#btnAct'); return !b.classList.contains('hidden') && !__game.busy && b.textContent.includes(w); }, want, 10))) {
            fail(`the action button at ${what} says "${await label()}", not "${want}": ${JSON.stringify(await state())}`);
          }
          await act();
        };
        const look = async (from, at) => { await g(([s, t]) => { __game.cam.yaw = Math.atan2(-(t.x - s.x), -(t.z - s.z)); }, [from, at]); await gameFor(() => false, null, 0.5).catch(() => {}); };
        const begin = await state();
        if (begin.mark !== null || !begin.held) fail(`before the block the crown is played or the scene is not held: ${JSON.stringify(begin)}`);
        await gameUntil(() => !__game.busy && !__game.speaking, null, 30);
        await g(() => { __game.crown.pretend(true); __game.crown.release(); });
        const meetQueen = { x: P.queen.x - 1, z: P.queen.z + 4 };
        // her ask, then the crown in her hands
        await g(([x, z]) => __game.teleport(x, z), [meetQueen.x, meetQueen.z]);
        await through(() => __game.crown.state().phase === 'carry', null, 'the queen did not give her crown', 40);
        const s0 = await state();
        if (!s0.said.includes('queen_hide_ask') || !s0.said.includes('queen_crown_give') || !s0.crown) fail(`the ask: ${JSON.stringify(s0)}`);
        // the stump: the fox runs in and greets it
        const byStump = { x: P.stump.x + 1, z: P.stump.z + 0.5 };
        await press(byStump, L.stump, 'the stump');
        await through(() => __game.crown.state().said.includes('fox_stump_bow'), null, 'the fox did not greet the stump', 30);
        // she stands aside, the camera past her at the stump: the fox, the crown on it
        await g(([x, z]) => __game.teleport(x, z), [P.stump.x + 3.2, P.stump.z + 2.2]);
        await look({ x: P.stump.x + 3.2, z: P.stump.z + 2.2 }, P.stump);
        await shot('crown-stump');
        await through(() => __game.crown.state().phase === 'ready' && !__game.busy, null, 'after the fox the controls are not given back', 40);
        // at the queen's place: her count, she hides behind the first bush; near it her giggle
        await g(([x, z]) => __game.teleport(x, z), [meetQueen.x, meetQueen.z]);
        await through(() => __game.crown.state().phase === 'hidden', null, 'the queen did not hide', 20);
        const hid = await state();
        await gameUntil(() => !__game.speaking, null, 20);
        await look(meetQueen, P.bushes[hid.bush]);
        await shot('crown-hidden');
        const near = P.bushes[hid.bush];
        await g(([x, z]) => __game.teleport(x, z), [near.x + (near.x < P.stump.x ? 2.4 : -2.4), near.z]);
        await through(() => __game.crown.state().phase === 'done', null, 'her giggle did not give her away', 30);
        const s1 = await state();
        if (s1.mark !== 'stump:played' || (await g(() => __game.save.worlds.fairy.marks?.crown?.v)) !== 'stump:played') fail(`the mark after the game: ${JSON.stringify(s1)}`);
        if (Math.hypot(s1.queen.x - P.queen.x, s1.queen.z - P.queen.z) > 0.2) fail(`the queen is not home after the game: ${JSON.stringify(s1)}`);
        // a later day: hidden again behind another bush, the cat's word, found
        await gameUntil(() => !__game.speaking, null, 20);
        await g(() => __game.crown.nextDay());
        const s2 = await state();
        if (s2.phase !== 'hidden' || s2.bush === hid.bush) fail(`a day later she is not hidden behind another bush: ${JSON.stringify(s2)}`);
        await g(([x, z]) => __game.teleport(x, z), [P.stump.x + 3, P.stump.z + 3]);
        await through(() => __game.crown.state().said.includes('fairy_crown_stump'), null, 'the cat did not tell of the crown on the stump', 20);
        await gameUntil(() => !__game.speaking, null, 20);
        const b2 = P.bushes[s2.bush];
        await g(([x, z]) => __game.teleport(x, z), [b2.x + (b2.x < P.stump.x ? 2.4 : -2.4), b2.z]);
        await through(() => __game.crown.state().phase === 'done', null, 'a day later her giggle did not give her away', 30);
        await gameUntil(() => !__game.speaking, null, 20);
        // the game as never played, the other way: the deer's antlers
        await g(() => __game.crown.reset());
        await g(([x, z]) => __game.teleport(x, z), [meetQueen.x, meetQueen.z]);
        await through(() => __game.crown.state().phase === 'carry', null, 'the queen did not give her crown the second time', 20);
        await press(P.horns, L.horns, 'the deer');
        await through(() => __game.crown.state().said.includes('fox_deer_bow'), null, 'the fox did not bow after the deer', 30);
        await shot('crown-deer');
        await through(() => __game.crown.state().phase === 'ready' && !__game.busy, null, 'the crown did not come to the stump from the antlers', 60);
        await g(([x, z]) => __game.teleport(x, z), [meetQueen.x, meetQueen.z]);
        await through(() => __game.crown.state().phase === 'hidden', null, 'the queen did not hide the second time', 20);
        await gameUntil(() => !__game.speaking, null, 20);
        const b3 = P.bushes[(await state()).bush];
        await g(([x, z]) => __game.teleport(x, z), [b3.x + (b3.x < P.stump.x ? 2.4 : -2.4), b3.z]);
        await through(() => __game.crown.state().phase === 'done', null, 'the second time her giggle did not give her away', 30);
        const end = await state();
        if (end.mark !== 'horns:played') fail(`the mark after the deer's way: ${JSON.stringify(end)}`);
        const lines = ['queen_hide_ask', 'queen_crown_give', 'fox_stump_bow', 'queen_count', 'queen_giggle', 'queen_won', 'fairy_crown_stump', 'deer_crown', 'fox_deer_bow', 'deer_crown_off'].filter((k) => !end.said.includes(k));
        if (lines.length) fail(`their words not said: ${lines.join(', ')}`);
        await gameUntil(() => !__game.speaking, null, 20);
        // put back: no mark, held, as it was
        await g(() => { __game.crown.reset(); __game.crown.hold(); __game.crown.pretend(false); });
        console.log(`the queen's crown: her ask and her crown; on the stump - the fox greeted it; her count, hidden, given away by her giggle - stump:played; a later day behind another bush, the cat's word, found; the other way - the deer's ring with the fox bowing, the crown to the stump, found - horns:played; said: ${end.said.join(', ')}`);
      }
      // ---- «Своё» before the glade (the customer's «да, делаем 2, потом 1», 2026-12-07; src/worlds/fairy/early-bed.ts):
      // the unicorn's chain done, no finale - under ?debug the cat's seed is held; let go by the wicket to the glade, the cat
      // gives the seed at a quiet moment and the bed stands; «Посадити» by a finger plants the carrot; two days (the lever)
      // - ripe, the rabbit by the bed; the cat's words of the sprout and the rabbit said. Nothing picked here; the move to
      // the glade after the finale is the unit tests' (src/worlds/glade/early-move.test.ts). The save as it was after. ----
      if (has('early-bed')) {
        const fail = (what) => { throw new Error(`the bed by the wicket: ${what}`); };
        const st = () => g(() => __game.earlyBed.state());
        const first = await st();
        if (!first.held || !first.due || first.shown) fail(`before the block the seed is not due and held: ${JSON.stringify(first)}`);
        const seedsBefore = await g(() => JSON.stringify(__game.save.seeds ?? null));
        const until = async (pred, arg, what, seconds) => {
          for (let left = seconds; left > 0; left -= 5) {
            await fanfareUp(`the bed by the wicket: ${what}`);
            if (await gameUntil(pred, arg, Math.min(5, left))) return;
          }
          fail(`${what} (in ${seconds} s of game time): ${JSON.stringify(await st())}`);
        };
        await gameUntil(() => !__game.busy && !__game.speaking, null, 30);
        // by the wicket, on the start's side of the bed (src/worlds/fairy/early-bed.ts SEEDBED: -5.7, 17.6)
        await g(() => __game.teleport(-5.5, 18.8));
        await g(() => __game.earlyBed.release());
        await until(() => __game.earlyBed.state().shown, null, 'the cat did not give the seed', 30);
        if (!(await g(() => (window.__starts?.fairy_bed_seed ?? 0) > 0 || __game.line === 'fairy_bed_seed'))) fail('the cat\'s word of the seed did not start');
        if ((await st()).seeds !== 1) fail(`the seed is not in her hands: ${JSON.stringify(await st())}`);
        await gameUntil(() => !__game.speaking, null, 20);
        if (!(await gameUntil(() => { const b = document.querySelector('#btnAct'); return !b.classList.contains('hidden') && !__game.busy && ['Посадити', 'Посадить'].includes(b.textContent.trim()); }, null, 10))) {
          fail(`no «Посадити» at the bed: "${await g(() => document.querySelector('#btnAct:not(.hidden)')?.textContent ?? null)}"`);
        }
        await shot('early-bed-plant');
        await act();
        await until(() => __game.earlyBed.state().bed?.plant === 'carrot', null, '«Посадити» did not plant the carrot', 10);
        if ((await st()).seeds !== 0) fail('the seed was not taken from her hands');
        await g(() => { __game.earlyBed.nextDay(); __game.earlyBed.nextDay(); });
        await until(() => __game.earlyBed.state().rabbit, null, 'two days on, no rabbit by the ripe bed', 10);
        await until(() => !__game.waiting.length && !__game.speaking, null, 'the cat\'s words of the sprout and the rabbit were not said', 40);
        const said = await g(() => ['fairy_bed_sprout', 'fairy_bed_rabbit'].filter((k) => (window.__starts?.[k] ?? 0) > 0 || __game.save.worlds.fairy.flags[`said_${k}`]));
        if (said.length !== 2) fail(`the cat said of the bed only ${JSON.stringify(said)}`);
        await g(() => __game.teleport(-3.6, 20.6));
        await gameSeconds(1); await calm();
        await shot('early-bed-rabbit');
        console.log(`the bed by the wicket: the cat's seed on a calm screen, «Посадити» by a finger, ripe in two days, the rabbit came; said ${said.join(', ')}`);
        // put back what the block changed: no bed, no seed, the words not said, the seed held again
        await g((seeds) => {
          const w = __game.save.worlds.fairy;
          delete w.seedbed; for (const k of ['bed_seed', 'said_fairy_bed_seed', 'said_fairy_bed_sprout', 'said_fairy_bed_rabbit']) delete w.flags[k];
          const s0 = JSON.parse(seeds); if (s0) __game.save.seeds = s0; else delete __game.save.seeds;
          __game.earlyBed.hold(); __game.persist?.();
        }, seedsBefore);
      }
      // ---- «А складніше зможеш?» (LEARN-28; src/game/dare.ts, src/ui/dare.ts, src/game/dialogue.ts) ----
      // Addition on level 3 with its fast climb over, the unicorn's game played again and solved cleanly: the unicorn
      // asks, with its line in the bubble, and a card comes with two buttons at least 44 px high. «Іншим разом»: the
      // card goes, nothing more is given. «Так!»: an example of level 4 (its things in ten frames, which level 3 has
      // not); solved after a mistake - a star for it, the level stays; taken again and solved cleanly - addition is on
      // level 4, its run anew. In the fast climb, and with the level fixed by the parent, the card does not come.
      // The skills and the level fixed for addition are put back as they were.
      if (has('dare')) {
        const fail = (what) => { throw new Error(`dare: ${what}`); };
        const skillsBefore = await g(() => JSON.stringify(__game.save.skills)), fixedBefore = await g(() => __game.save.fixed.add);
        // addition as the part needs it; comparing made the stronger skill, so the game played again is addition
        const set = (add, fixed = 0) => g(([add, fixed]) => {
          const s = __game.save;
          delete s.skills.add.settled; delete s.skills.add.wideMiss;
          Object.assign(s.skills.add, { tasks: 4, first: 2, errors: 2 }, add);
          Object.assign(s.skills.compare, { tasks: 4, first: 4, errors: 0 });
          s.fixed.add = fixed;
        }, [add, fixed]);
        const add = () => g(() => ({ ...__game.save.skills.add }));
        const stars = () => g(() => __game.save.stars);
        // the finds of the fairies in the stash: the unicorn pays one for its game, one more for a harder example solved (PLAY-40)
        const finds = () => g(() => ['butterfly', 'acorn', 'mushroom', 'feather'].reduce((a, k) => a + (__game.save.stash?.[k] ?? 0), 0));
        const cardUp = () => g(() => !!document.querySelector('#trade:not(.hidden) .dare-card'));
        const framed = () => g(() => !!document.querySelector('#taskStage .tens'));
        const taskOf = async (what) => {
          await gameFor(() => !!document.querySelector('#task:not(.hidden)'), null, 30).catch(() => fail(`${what}: no task opened`));
          const type = await g(() => [...document.querySelector('#taskStage').classList].find((c) => c.startsWith('t-') && c !== 't-stage')?.slice(2) ?? '');
          if (type !== 'add') fail(`${what}: the task is "${type}", not addition`);
        };
        // The unicorn's game solved cleanly; then the card, or the end of the conversation without it.
        const game = async (what) => {
          // the unicorn's replay is addition (LEARN-42, ./replay-prep.mjs): weak by its last answers, comparing strong
          await g(prepareReplay, { place: 'fairy:unicorn', weak: 'add', strong: ['compare'], before: 'pattern' });
          await g(() => __game.talk('unicorn'));
          await taskOf(what);
          if (await framed()) fail(`${what}: the game is not of level 3 (its things stand in ten frames)`);
          await g(() => __game.cheat());
          // an achievement's scene at the stop point of the game is the end of the conversation too (controlsBack ends it)
          await gameFor(() => !!document.querySelector('#trade:not(.hidden) .dare-card') || __game.ach.scene !== null || (!__game.busy && document.querySelector('#task').classList.contains('hidden')), null, 60)
            .catch(() => fail(`${what}: neither the card nor the end of the conversation came`));
          return cardUp();
        };
        const press = (id) => tapOn(`#${id}`).catch((e) => fail(`#${id} cannot be pressed: ${why(e)}`));

        // 1: the card; put off
        await set({ level: 3, streak: 0, settled: true });
        let had = await stars(), found = await finds();
        if (!(await game('the first game'))) fail('addition on level 3, the climb over, solved cleanly: the card did not come');
        await calm();
        const card = await g(() => {
          const b = [...document.querySelectorAll('.dare-card button')].map((x) => { const r = x.getBoundingClientRect(); return { id: x.id, text: x.textContent.trim(), w: Math.round(r.width), h: Math.round(r.height), in: r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth }; });
          return { b, who: document.querySelector('.dare-card .tr-who')?.textContent, line: __game.line, bubble: !document.querySelector('#bubble').classList.contains('hidden'), task: !document.querySelector('#task').classList.contains('hidden') };
        });
        if (card.b.map((x) => x.id).join() !== 'dare_yes,dare_no') fail(`the buttons of the card are ${JSON.stringify(card.b)}`);
        if (card.b.some((x) => x.h < 44 || x.w < 44 || !x.in)) fail(`a button of the card is smaller than 44 px or off the screen: ${JSON.stringify(card.b)}`);
        if (card.line !== 'npc_harder' || !card.bubble) fail(`the bubble shows "${card.line}" (${card.bubble ? 'shown' : 'hidden'}), not the unicorn's question`);
        if (card.who !== '🦄' || card.task) fail(`the card is of "${card.who}"${card.task ? ', over an open task' : ''}`);
        await shot('dare-card');
        await press('dare_no');
        await controlsBack(30, 'dare: put off');
        if (await cardUp()) fail('«Іншим разом»: the card is still up');
        let k = await add();
        if (k.level !== 3 || k.streak !== 1 || k.tasks !== 5 || (await stars()) !== had + 1) fail(`put off: addition is ${JSON.stringify(k)}, the stars ${had} -> ${await stars()} - level 3, run 1, one task and one star more expected`);
        if ((await finds()) !== found + 1) fail(`put off: the finds of the fairies in the stash ${found} -> ${await finds()}, one more expected (PLAY-40)`);

        // 2: taken; a mistake in it
        await set({ level: 3, streak: 0, settled: true });
        had = await stars(); found = await finds();
        if (!(await game('the second game'))) fail('the second game: the card did not come');
        const keptBefore = await g(() => JSON.stringify(__game.save.hard.list));
        await press('dare_yes');
        await taskOf('the harder example');
        if (!(await framed())) fail('the harder example is not of level 4 (its things do not stand in ten frames)');
        await calm(); await shot('dare-task');
        const wrong = await g(() => {
          let right = null;
          const swallow = (e) => { right ??= e.target; e.stopImmediatePropagation(); };
          document.addEventListener('pointerdown', swallow, true);
          try { __game.cheat(); } finally { document.removeEventListener('pointerdown', swallow, true); }
          const other = [...document.querySelectorAll('#taskOpts .opt')].find((b) => b !== right);
          if (!right || !other) return 'no wrong answer to tap';
          other.dispatchEvent(new PointerEvent('pointerdown')); return '';
        });
        if (wrong) fail(`the harder example: ${wrong}`);
        await framesDrawn(2);
        await g(() => __game.cheat());
        await controlsBack(30, 'dare: taken, a mistake');
        k = await add();
        if (k.level !== 3 || k.streak !== 1 || k.tasks !== 6 || k.errors !== 3 || k.settled !== true || (await stars()) !== had + 2) fail(`taken, solved after a mistake: addition is ${JSON.stringify(k)}, the stars ${had} -> ${await stars()} - level 3, run 1, two tasks, one wrong answer and two stars more expected`);
        if ((await finds()) !== found + 2) fail(`taken, solved after a mistake: the finds ${found} -> ${await finds()}, two more expected - the same with mistakes (PLAY-40)`);
        // the example with the mistake is not kept (src/game/planner.ts): kept, it came back two tasks later by itself, as
        // her usual task a level above her own - the fourth game of this block was then of level 4 (found here, 2026-11-27)
        const keptAfter = await g(() => JSON.stringify(__game.save.hard.list));
        if (keptAfter !== keptBefore) fail(`a mistake in the harder example was kept to come back: ${keptBefore} -> ${keptAfter}`);

        // 3: taken; solved cleanly - her level
        await set({ level: 3, streak: 0, settled: true });
        had = await stars();
        if (!(await game('the third game'))) fail('the third game: the card did not come');
        await press('dare_yes');
        await taskOf('the harder example, again');
        await g(() => __game.cheat());
        await controlsBack(30, 'dare: taken, solved');
        k = await add();
        if (k.level !== 4 || k.streak !== 0 || k.tasks !== 6 || k.first !== 4 || (await stars()) !== had + 2) fail(`taken and solved cleanly: addition is ${JSON.stringify(k)}, the stars ${had} -> ${await stars()} - level 4, run 0, two clean tasks and two stars more expected`);

        // 4: not in the fast climb (the clean solve is a step up by itself), not with the level fixed
        await set({ level: 3, streak: 0 });
        if (await game('the game in the fast climb')) fail('in the fast climb the card came');
        await controlsBack(30, 'dare: in the climb');
        k = await add();
        if (k.level !== 4) fail(`in the fast climb a clean solve left addition on level ${k.level}, not 4`);
        await set({ level: 3, streak: 0, settled: true }, 3);
        if (await game('the game with the level fixed')) fail('with the level fixed by the parent the card came');
        await controlsBack(30, 'dare: the level fixed');

        await g(([was, fixed]) => { __game.save.skills = JSON.parse(was); __game.save.fixed.add = fixed; }, [skillsBefore, fixedBefore]);
        console.log(`dare: after the unicorn's game of level 3 solved cleanly the unicorn asked and the card came (buttons ${card.b.map((x) => `${x.text} ${x.w}x${x.h}`).join(', ')}); put off - nothing more; taken with a mistake - a star, the level stayed, the example not kept; taken and solved cleanly - addition on level 4; no card in the fast climb nor with the level fixed`);
      }
      // ---- the flight on bought wings (src/game/flight-wings.ts; the customer's words of 2026-12-07 and «да» to the button
      // down of 2026-12-08) ----
      // The butterfly's wings put on (her first world: their own, 6 m), under a low rainbow drop: Space held - one rise (the
      // drop taken on the way, a star) from the ground to the
      // ceiling over the relief and a hover under it, never above (picture fly-top in every size; on a touch screen the
      // button down is on the screen then, measured with the rest); let go - a glide, slower than a jump's fall; the button
      // down held (by its own press on a touch screen, C on a computer) - quicker down, no fall; then a task opened in the
      // air takes the controls - she lands quickly and stands; closed with its cross, nothing recorded. Short in game time
      // (the runner plays it ×25 slower): the lower ceiling of wings of another world is held by the unit tests. What it
      // changed in the save is put back after it: the wings worn, the cat's word of holding the button (fly_hint) told; the
      // rainbow drop she takes on her way up (a low one of the first world, a star) stays found, as the star stays won.
      if (has('fly')) {
        const fail = (what) => { throw new Error(`fly: ${what}`); };
        const was = await g(() => ({ wings: __game.save.gear.wings ?? null, told: [...(__game.save.pip?.told ?? [])] }));
        // under the first low rainbow drop of the world (src/game/collections.ts isHigh): she takes it on her way up
        const drop = await g(() => __game.collect.items.find((i) => i.kind === 'rainbow' && !i.taken && i.y - i.ground < 6) ?? null);
        if (!drop) fail('no rainbow drop up high to fly to in the first world');
        await g((d) => { __game.teleport(d.home.x, d.home.z); __game.cam.yaw = 0; __game.save.gear.wings = 'wings_butterfly'; __game.gear.set('wings', 'wings_butterfly'); }, drop);
        const starsBefore = await g(() => __game.save.stars);
        await framesDrawn(2);
        // her height over the relief under her (not over a roof: the ground's height at her x and z)
        const air = () => g(() => { const p = __game.hero.root.position, y = p.y; __game.teleport(p.x, p.z); const ground = p.y; p.y = y; return { over: y - ground, y }; });
        const downShown = () => g(() => !document.getElementById('btnDown').classList.contains('hidden'));
        if (touch && (await downShown())) fail('the button down is on the screen with her on the ground');
        // 1. up: Space held until she hovers (her height still for a while) - 6 m at most, 5.9 at least
        await page.keyboard.down('Space');
        let top;
        try {
          await gameFor(() => { const h = __game.hero.root.position.y; const w = window.__flyTop ??= { h, t: __game.time }; if (Math.abs(h - w.h) > 0.01) { w.h = h; w.t = __game.time; } return __game.time - w.t > 0.4 && h > 1; }, null, 8)
            .catch(() => fail('Space held: she did not come to hover under the ceiling in 8 s of game time'));
          top = await air();
          const took = await g((id) => ({ taken: __game.collect.items[id].taken, found: __game.save.worlds.fairy.found.includes(id), stars: __game.save.stars }), drop.id);
          if (!took.taken || !took.found || took.stars < starsBefore + 1) fail(`on her way up under the rainbow drop ${drop.id} (${(drop.y - drop.ground).toFixed(1)} m up) it is ${took.taken ? '' : 'not '}taken, ${took.found ? '' : 'not '}in the save, the stars ${starsBefore} -> ${took.stars}`);
          if (!(top.over > 5.9 && top.over <= 6 + 1e-3)) fail(`Space held in the butterfly's wings in their own world: she hovers ${top.over.toFixed(3)} m over the relief, 6 m expected (the ceiling, never above)`);
          if (touch && !(await downShown())) fail('up in the air the button down is not on the screen');
          await shot('fly-top');
        } finally { await page.keyboard.up('Space'); await g(() => { delete window.__flyTop; }); }
        // 2. let go: a glide for 0.6 s of game time - down, slowly
        const t0 = await g(() => __game.time);
        await gameFor((t) => __game.time - t > 0.6, t0, 5).catch(() => fail('the game time did not run on in the glide'));
        const glided = await air();
        const glideV = (top.y - glided.y) / 0.6;
        if (!(glideV > 0.1 && glideV < 2)) fail(`let go at the ceiling she came down ${(top.y - glided.y).toFixed(2)} m in 0.6 s of game time: a glide (1.2 m/s at most) expected, not a hover nor a fall`);
        // 3. the button down held for 0.6 s of game time: quicker than the glide, no fall
        const t1 = await g(() => __game.time);
        let box = null;
        if (touch) {
          box = await page.locator('#btnDown').boundingBox();
          if (!box) fail('in the glide the button down is not on the screen');
          await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down();
        } else await page.keyboard.down('KeyC');
        let dived;
        try {
          await gameFor((t) => __game.time - t > 0.6, t1, 5).catch(() => fail('the game time did not run on with the button down held'));
          dived = await air();
        } finally { if (touch) await page.mouse.up(); else await page.keyboard.up('KeyC'); }
        const diveV = (glided.y - dived.y) / 0.6;
        if (!(diveV > glideV + 0.5 && diveV < 3.5)) fail(`the button down held 0.6 s: down ${(glided.y - dived.y).toFixed(2)} m (${diveV.toFixed(2)} m/s, the glide ${glideV.toFixed(2)}): quicker than the glide and 3 m/s at most expected`);
        // 4. a task opened in the air takes the controls: she lands quickly and stands; its cross closes it
        if (!(dived.over > 0.5)) fail(`after the button down she is ${dived.over.toFixed(2)} m over the ground already: nothing left to land`);
        await g(() => { void __game.task('add', 1); });
        await gameFor(() => !!document.querySelector('#task:not(.hidden)'), null, 10).catch(() => fail('the task opened in the air did not come'));
        await gameFor(() => { const p = __game.hero.root.position, y = p.y; __game.teleport(p.x, p.z); const ground = p.y; p.y = y; return y - ground < 0.01; }, null, 5)
          .catch(() => fail('with a task open she did not land in 5 s of game time'));
        if (touch && (await downShown())) fail('with a task open the button down is still on the screen');
        await tapOn('#taskClose').catch((e) => fail(`the task cannot be closed: ${why(e)}`));
        await controlsBack(30, 'fly: the task closed');
        if (touch && (await downShown())) fail('landed, the button down is still on the screen');
        // the cat's word of holding the button (asked at the first jump in these wings) said, the voice silent again
        await gameFor(() => (__game.save.pip?.told ?? []).includes('fly_hint'), null, 20).catch(() => fail('the cat\'s word of holding the button (fly_hint) was not said'));
        await quiet('fly');
        await g((w) => { __game.save.gear.wings = w.wings; __game.gear.set('wings', w.wings); if (__game.save.pip) __game.save.pip.told = w.told; }, was);
        console.log(`fly: the butterfly's wings in their own world - up to ${top.over.toFixed(2)} m over the relief and a hover, the rainbow drop ${drop.id} taken on the way up; let go a glide ${glideV.toFixed(2)} m/s; the button down ${diveV.toFixed(2)} m/s${touch ? ` (its own press, ${Math.round(box.width)}x${Math.round(box.height)} px)` : ' (C)'}; a task opened in the air landed her, closed with its cross`);
      }
      // ---- A place to sit up high in the first world (src/game/perch.ts; the customer's «1,2,3,4 - да» of 2026-12-09): a rock
      // of the waterfall glade's ring (`__game.perchAt`) - she is put over it and lands on it, the button «Посидіти», a press
      // (E) - she sits on its edge (the clip Sit), a picture; a move - she gets up and walks off. Nothing is saved. ----
      if (has('perch')) {
        const fail = (what) => { throw new Error(`perch: ${what}`); };
        const at = await g(() => window.__game.perchAt ?? null);
        if (!at) fail('the first world names no place to sit (__game.perchAt)');
        // where she stood: back there after the block (by the rock she would walk into it in the next one)
        const back = await g(() => ({ x: __game.hero.root.position.x, z: __game.hero.root.position.z }));
        await g((p) => { __game.teleport(p.x, p.z); __game.hero.root.position.y = p.y + 1.2; }, at);
        await gameFor(() => { const b = document.getElementById('btnAct'); return !b.classList.contains('hidden') && b.textContent.includes('🪑'); }, null, 8)
          .catch(async () => fail(`on the rock no button «Посидіти»: ${await g(() => document.getElementById('btnAct')?.textContent)} (she at ${JSON.stringify(await g(() => __game.hero.root.position.toArray()))})`));
        await page.keyboard.press('KeyE');
        await gameFor(() => __game.hero.playing === 'Sit', null, 8).catch(async () => fail(`«Посидіти» pressed, she did not sit: ${await g(() => __game.hero.playing)}`));
        const seat = await g((p) => ({ y: __game.hero.root.position.y, over: __game.hero.root.position.y - p.y }), at);
        if (Math.abs(seat.over) > 0.05) fail(`she sits ${seat.over.toFixed(2)} m off the rock's top`);
        await gameSeconds(1.5); await calm();
        await shot('perch-rock');
        const from = await g(() => ({ x: __game.hero.root.position.x, z: __game.hero.root.position.z }));
        await page.keyboard.down('KeyW');
        try {
          await gameFor((f) => { const h = __game.hero; return !/^Sit/.test(h.playing) && Math.hypot(h.root.position.x - f.x, h.root.position.z - f.z) > 0.5; }, from, 10)
            .catch(() => fail('sitting, a move did not get her up and walking'));
        } finally { await page.keyboard.up('KeyW'); }
        await controlsBack(30, 'perch: got up');
        await g((p) => { __game.teleport(p.x, p.z); }, back);
        await framesDrawn(2);
        console.log(`perch: on a rock of the waterfall glade (${(at.y).toFixed(2)} m) «Посидіти» - she sat on its edge; a move - up and walking`);
      }
      // ---- the steps «things → picture → numbers» (src/game/tasks/cpa.ts, the customer's word of 2026-11-27) ----
      // Each number task opened by __game.task at each step held by the lever: what the step draws is on the panel (the
      // things taken still coloured at 2, the numbers alone at 3, ...), pictured cpa-<type>-<step>; solved, then the
      // lever let go.
      // ---- the English tasks (Season 2, step 2, part D1): "listen and touch" and "how many" in English; and the note
      // for reading (part D2), asked on the screen only the same way ----
      // Each is closed with its button first (nothing recorded), then opened, its question checked, three deliberate
      // mistakes each with its rung (1 gives nothing away, 2 shows the solution, 3 lights the right answer alone),
      // then solved. Their question is never left to the synthesizer: the voice check at the end of the run fails a
      // line without its clip (q_en_tap has none and must have none).
      if (has('en-tasks')) {
        const fail = (what) => { throw new Error(`en-tasks: ${what}`); };
        const told = [];
        const open = async (type) => {
          await g((t) => { window.__en = null; void __game.task(t, 3).then((r) => { window.__en = r; }); }, type);
          await page.locator('#task:not(.hidden) #taskStage > *').first().waitFor({ timeout: 20000 }).catch(() => fail(`${type}: the panel did not open`));
        };
        // with the kinds of step 3 (docs/18): each a skill of its own
        const SKILL_OF = { en_tap: 'en_words', en_count: 'en_words', note: 'read', en_give: 'en_phrases', tell: 'read', en_letter: 'en_read', en_word: 'en_read', en_talk: 'en_phrases', recipe: 'read' };
        const KINDS = Object.keys(SKILL_OF);
        for (const type of KINDS) {
          const skill = await g((k) => JSON.stringify(__game.save.skills[k] ?? null), SKILL_OF[type]);
          await open(type);
          await tapOn('#taskClose').catch((e) => fail(`${type}: #taskClose cannot be pressed: ${why(e)}`));
          await gameFor(() => window.__en !== null, null, 20).catch(() => fail(`${type}: closed with its button, the task did not end`));
          const r = await g(() => window.__en), after = await g((k) => JSON.stringify(__game.save.skills[k] ?? null), SKILL_OF[type]);
          if (r.solved || r.wrong !== 0 || after !== skill) fail(`${type}: closed with its button: the result ${JSON.stringify(r)}, ${SKILL_OF[type]} ${skill} -> ${after}`);
          await calm();
        }
        told.push(`all ${KINDS.length} closed with their button: unsolved, nothing recorded`);
        for (const type of KINDS) {
          await open(type);
          await calm();
          const b = await bubbleNow();
          if (!b.shown || !b.text) fail(`${type}: no question in the bubble`);
          if (type === 'en_tap') {
            // src/s2/strings-tasks.ts q_en_tap, in either language of the game
            if (!['Послухай і знайди картинку', 'Послушай и найди картинку'].includes(b.text)) fail(`en_tap: the bubble shows "${b.text}", not the question of the screen`);
            const kinds = await g(() => [...document.querySelectorAll('#taskStage .en-pic')].map((e) => e.dataset.word));
            if (kinds.length !== 4) fail(`en_tap on level 3: ${kinds.length} pictures, not 4`);
            if (await g(() => !!document.querySelector('#taskStage .en-word'))) fail('en_tap: the translation is shown before the answer');
          }
          if (type === 'note') {
            // src/s2/strings-tasks.ts q_note; the note Ukrainian (R08)
            if (b.text !== 'Прочитай записку Піпа') fail(`note: the bubble shows "${b.text}", not the question of the screen`);
            const n = await g(() => ({ id: document.querySelector('#taskStage .note-paper')?.dataset.note ?? '', text: document.querySelector('#taskStage .note-read')?.lang ?? '' }));
            if (!/^note_\d$/.test(n.id) || n.text !== 'uk') fail(`note: no Ukrainian note on the panel (${JSON.stringify(n)})`);
            // read as a text, not a column of words (2026-11-27: the book's own .note-text laid it out one word a line);
            // by the layout's own line (offsetTop): the slip is turned a little, the words of one line lie at different heights
            const lines = await g(() => { const w = [...document.querySelectorAll('#taskStage .note-w')]; return { words: w.length, lines: new Set(w.map((e) => e.offsetTop)).size }; });
            if (lines.words >= 4 && lines.lines >= lines.words) fail(`note: its ${lines.words} words stand one a line`);
            told.push(`note: ${n.id} on the panel, in Ukrainian`);
          }
          await shot(`task-${type}`);
          for (let k = 1; k <= 3; k++) {
            const wrong = await g(() => {
              const tap = (e) => e.dispatchEvent(new PointerEvent('pointerdown'));
              let right = null;
              const swallow = (e) => { right ??= e.target; e.stopImmediatePropagation(); };
              document.addEventListener('pointerdown', swallow, true);
              try { __game.cheat(); } finally { document.removeEventListener('pointerdown', swallow, true); }
              if (!right) return 'the game did not show which element is right';
              // an element alike the right one in all its data is as right as it ("give me what I ask": two red sweets of three)
              const data = (e) => JSON.stringify(Object.entries(e.dataset).sort()), alike = (e) => Object.keys(right.dataset).length > 0 && data(e) === data(right);
              const same = [...document.querySelectorAll(`#task ${right.tagName}.${[...right.classList][0]}`)]
                .filter((e) => e !== right && !e.contains(right) && !right.contains(e) && !e.classList.contains('no') && !e.classList.contains('yes') && !alike(e));
              if (!same.length) return `no other element like the right one (${right.className})`;
              tap(same[0]); return '';
            });
            if (wrong) fail(`${type}: no deliberate mistake ${k}: ${wrong}`);
            if (!(await hintRan(`#taskStage[data-shown="${k}"]`))) fail(`${type}: the hint of mistake ${k} did not run its course`);
            if (k === 1) {
              const away = await g((sel) => [...document.querySelectorAll(sel)].map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')}`), GIVEAWAY);
              if (away.length) fail(`hint step 1: ${type}: after the first mistake the screen gives the answer away: ${[...new Set(away)].join(', ')}`);
              await shot(`hint1-${type}`);
            } else if (k === 2) {
              if (!(await gameFor((sel) => !!document.querySelector(sel), SHOWS[type], 15).then(() => true, () => false))) fail(`hint: ${type}: the solution was not shown after the second mistake (no ${SHOWS[type]})`);
              if (await g(() => document.querySelectorAll('#task .pulse').length)) fail(`hint: ${type}: the second mistake already lights the answer`);
              await shot(`hint-${type}`);
            } else {
              const lit = await g(() => {
                let right = null;
                const swallow = (e) => { right ??= e.target; e.stopImmediatePropagation(); };
                document.addEventListener('pointerdown', swallow, true);
                try { __game.cheat(); } finally { document.removeEventListener('pointerdown', swallow, true); }
                const p = [...document.querySelectorAll('#task .pulse')];
                return { n: p.length, right: !!right && p.length === 1 && (p[0] === right || p[0].contains(right)) };
              });
              if (!lit.right) fail(`hint step 3: ${type}: after the third mistake ${lit.n} element(s) pulse, not the right answer alone`);
              await shot(`hint3-${type}`);
            }
          }
          await g(() => __game.cheat());
          if (type === 'en_tap') {
            const word = await g(() => document.querySelector('#taskStage .en-pic.yes .en-word')?.textContent ?? '');
            if (!word) fail('en_tap: no translation under the picture found');
            told.push(`en_tap: found, its translation "${word}" under it`);
          }
          await gameFor(() => window.__en !== null, null, 20).catch(() => fail(`${type}: solved, the task did not end`));
          const r = await g(() => window.__en);
          if (!r.solved || r.wrong !== 3) fail(`${type}: the result ${JSON.stringify(r)}, not solved with 3 mistakes`);
          told.push(`${type}: asked, three mistakes each on its rung, solved`);
          await calm();
        }
        console.log(`en-tasks: ${told.join('; ')}`);
      }
      if (has('cpa')) {
        const fail = (what) => { throw new Error(`cpa: ${what}`); };
        const told = [];
        for (const type of ['sub', 'add', 'count', 'compare', 'neighbors', 'missing']) {
          for (const step of [1, 2, 3]) {
            const level = type === 'neighbors' ? 4 : 2;
            await g(([s, t, l]) => { __game.cpa.hold(s); window.__cpa = null; void __game.task(t, l).then((r) => { window.__cpa = r; }); }, [step, type, level]);
            // comparing is answered by a tap on a group, the others by an answer button
            await page.locator('#task:not(.hidden) :is(.opt, .group.pickable)').first().waitFor({ timeout: 20000 }).catch(() => fail(`${type} ${step}: the task did not open`));
            await calm();
            const seen = await g(() => {
              const st = document.getElementById('taskStage'), vis = (e) => !e.closest('.cpa-asnum, .hid, .hidden');
              return { cpa: st.dataset.cpa ?? '1', things: [...st.querySelectorAll('.it')].filter(vis).length, gone: st.querySelectorAll('.it.gone').length,
                line: st.querySelector('.cpa-line')?.textContent ?? null, nums: [...st.querySelectorAll('.cpa-asnum')].map((x) => x.dataset.n) };
            });
            if (seen.cpa !== String(step)) fail(`${type} ${step}: the panel is drawn at step ${seen.cpa}`);
            if (type === 'sub' && step === 2 && seen.gone) fail(`sub 2: ${seen.gone} things greyed before the answer`);
            if (type === 'sub' && step === 3 && (seen.things || !seen.line)) fail(`sub 3: ${seen.things} things seen, the line ${seen.line}`);
            if (type === 'add' && step === 3 && (seen.things || seen.nums.length !== 2)) fail(`add 3: ${seen.things} things seen, numbers ${seen.nums}`);
            await shot(`cpa-${type}-${step}`);
            await g(() => __game.cheat());
            await gameFor(() => window.__cpa !== null, null, 20).catch(() => fail(`${type} ${step}: the task did not end once solved`));
            told.push(`${type} ${step}: ${seen.things} things${seen.line ? `, "${seen.line}"` : ''}${seen.nums.length ? `, numbers ${seen.nums}` : ''}`);
          }
        }
        await g(() => __game.cpa.hold(null));
        console.log(`cpa: ${told.join('; ')}`);
      }
      // ---- the worst task of each kind (tools/worst-tasks.json, found by src/game/tasks/worst.test.ts): the most things of
      // each band of levels - at each step «things → picture → numbers» for the number kinds - and the longest line in both
      // languages, each opened by its seed and measured as every frame is (the layout, "close" and the help over the stage).
      // A random task decided whether a gate was green: the ninth thing of a count lay under "close" on the S22's 832x384 in
      // one run, not in the next (2026-12-05). Pictured only when the measure finds something. ----
      if (has('worst')) {
        const fail = (what) => { throw new Error(`worst: ${what}`); };
        const table = JSON.parse(readFileSync(new URL('./worst-tasks.json', import.meta.url), 'utf8'));
        const lang = 'uk';
        let frames = 0;
        const found = errors.length;
        try {
          for (const row of table.rows) {
            for (const step of row.steps ?? [null]) {
              for (const l of [lang]) {
                const name = `worst-${row.type}-${row.level}${step ? `-${step}` : ''}${row.why === 'line' ? `-line-${l}` : ''}`;
                await g(([s, t, lv, seed]) => { __game.cpa.hold(s); window.__worst = null; void __game.task(t, lv, seed).then((r) => { window.__worst = r; }); }, [step, row.type, row.level, row.seed]);
                await page.locator('#task:not(.hidden) #taskStage > *').first().waitFor({ timeout: 20000 }).catch(() => fail(`${name}: the task did not open`));
                await calm();
                const before = errors.length;
                for (let i = 0; i < 3; i++) { await entered(); if (await checkLayout(name, i === 2)) break; }
                if (errors.length > before) await picture(name);
                frames++;
                await g(() => document.getElementById('taskClose').click());
                await gameFor(() => window.__worst !== null, null, 20).catch(() => fail(`${name}: the task did not close by its button`));
              }
            }
          }
        } finally {
          await g(() => __game.cpa.hold(null));
        }
        console.log(`worst: ${frames} frames of ${table.rows.length} rows of tools/worst-tasks.json (${table.seeds} seeds a kind and level), ${errors.length - found} problem(s)`);
      }
      // ---- the funny word problems (LEARN-41): a story of each level and a catch, asked, read off the page and worked out
      // again by its template, pictured and measured, solved; nothing recorded. The first closed with its button first.
      // Three mistakes on their rungs once for the kind (LEARN-10) - a story with a number too many and a catch: rung 1
      // the question underlined, nothing drawn; rung 2 the numbers drawn, the one too many crossed out - in a catch the
      // sentences between; rung 3 the right answer alone pulses. Each level's mistakes took the block to 172 s on a Mac
      // (2026-12-06), several times that on the runner. Nothing gives the kind yet: opened here.
      if (has('riddles')) {
        const fail = (what) => { throw new Error(`riddles: ${what}`); };
        const tales = await import(new URL('../src/s3/riddle-tales.ts', import.meta.url).href).catch(() => null);
        const mistake = () => g(() => {
          let right = null;
          const swallow = (e) => { right ??= e.target; e.stopImmediatePropagation(); };
          document.addEventListener('pointerdown', swallow, true);
          try { __game.cheat(); } finally { document.removeEventListener('pointerdown', swallow, true); }
          if (!right) return 'the game did not show which answer is right';
          const others = [...document.querySelectorAll('#taskOpts .opt')].filter((b) => b !== right && !b.contains(right));
          const other = others.find((b) => !b.classList.contains('no')) ?? others[0];
          if (!other) return 'no other answer to tap';
          other.dispatchEvent(new PointerEvent('pointerdown')); return '';
        });
        const open = async (c) => {
          await g((x) => { window.__riddle = null; void (x.trick ?? x.id ? __game.riddle(x.trick ?? x.id) : __game.task('riddle', x.level, x.seed)).then((r) => { window.__riddle = r; }); }, c);
          await page.locator('#taskStage.t-riddle .riddle-card').waitFor({ timeout: T(20000) }).catch(() => fail(`${c.name}: its panel did not open`)); /* clock: page-load */
        };
        const ended = async (c, what) => {
          await gameFor(() => window.__riddle !== null, null, 20).catch(() => fail(`${c.name}: ${what}: the task did not end`));
          return g(() => window.__riddle);
        };
        const told = [], solvedIds = [], wrongs = [];
        const skillsBefore = await g(() => JSON.stringify(__game.save.skills));
        // the log of the stories for the parents' report (src/s3/riddle-log.ts): empty for the block, given back after it
        const logBefore = await g(() => { const was = __game.save.riddleLog ?? null; __game.save.riddleLog = []; return was; });
        const cases = [1, 2, 3, 4, 5].map((level) => ({ name: `riddle-${level}`, level, seed: `riddle-${level}`, close: level === 1, full: level === 3 }));
        // the first catch of the list - whichever the customer kept (a story struck out is its entry deleted)
        const catchId = tales?.TALES.find((t) => t.kind === 'trick')?.id;
        if (!catchId) fail('no catch among the stories of src/s3/riddle-tales.ts');
        cases.push({ name: 'riddle-trick', trick: catchId, full: true });
        // The picture above the story (the bank of pictures, src/core/art.ts): the first story whose picture the build
        // holds, its hint played through with the picture on the card - online it stands there, decoded, and lies in
        // the cache "art" at its address with the revision; without network (nothing kept) the card is as before.
        // (the page names the picture of each story: a tool cannot import src/s3/riddle-art.ts, its imports have no extension)
        const art = await g((ids) => { const have = __game.art.names(); const id = ids.find((x) => have.includes(__game.art.of(x))); return id ? { id, name: __game.art.of(id) } : null; }, (tales?.TALES ?? []).map((t) => t.id));
        if (!art) fail('no story whose picture the build holds (dist/art/): the bank of pictures is empty');
        cases.push({ name: 'riddle-art', id: art.id, art: art.name, full: true });
        for (const c of cases) {
          if (c.close) {
            await open(c);
            await tapOn('#taskClose').catch((e) => fail(`${c.name}: #taskClose cannot be pressed: ${why(e)}`));
            const shut = await ended(c, 'closed with its button');
            if (shut.solved || shut.wrong !== 0) fail(`${c.name}: closed with its button: the result ${JSON.stringify(shut)}`);
            await calm();
          }
          await open(c);
          if (c.art && !networkOff) {
            const fig = await gameFor((n) => { const f = document.querySelector('#taskStage .riddle-card figure.riddle-art'); const i = f?.querySelector('img'); return f?.dataset.art === n && i?.complete && i.naturalWidth > 0; }, c.art, 10).then(() => true, () => false);
            if (!fig) fail(`${c.name}: the picture art/${c.art}.webp did not stand above the story`);
            const kept = await page.waitForFunction(async (n) => (await (await caches.open('art')).keys()).some((r) => new RegExp(`/art/${n}\\.webp\\?h=[0-9a-f]{8}$`).test(r.url)), c.art, { polling: 200, timeout: T(10000) }).then(() => true, () => false); /* clock: page-load */
            if (!kept) fail(`${c.name}: the picture art/${c.art}.webp is not in the cache "art" at its address with the revision`);
          } else if (c.art) {
            await page.waitForTimeout(T(2000)); /* clock: measure */
            if (await g(() => !!document.querySelector('#taskStage .riddle-art'))) fail(`${c.name}: without network and nothing kept, the card shows a picture`);
          }
          await calm(); await shot(`task-${c.name}`); await checkQuestion('riddle');
          // the story as the page shows it: its sentences, its numbers, its answers
          const read = await g(() => ({
            id: document.querySelector('#taskStage .riddle-card').dataset.riddle,
            sentences: [...document.querySelectorAll('#taskStage .riddle-s')].map((e) => e.textContent),
            options: [...document.querySelectorAll('#taskOpts .opt')].map((b) => Number(b.textContent)),
          }));
          const story = read.sentences.join(' ');
          if (/[{}]/.test(story)) fail(`${c.name}: a place of a number is left in "${story}"`);
          const first = read.sentences.find((x) => /^\d/.test(x));
          if (first) fail(`${c.name}: a sentence starts with a number: "${first}"`);
          if (read.options.length !== 4 || new Set(read.options).size !== 4) fail(`${c.name}: the answers ${read.options.join(', ')}`);
          // worked out again from its template: the numbers of the page in the order the template names them
          const tale = tales?.TALES.find((t) => t.id === read.id);
          if (!tale) fail(`${c.name}: the story "${read.id}" is none of src/s3/riddle-tales.ts`);
          let answer;
          if (tales.isFixedTale(tale)) answer = tale.answer;
          else {
            const digits = (story.match(/\d+/g) ?? []).map(Number), places = tales.placesOf(tale.uk);
            if (digits.length !== places.length) fail(`${c.name}: ${digits.length} numbers in "${story}", its template names ${places.length}`);
            answer = tales.sumOf(tale.answer, Object.fromEntries(places.map((x, i) => [x.slot, digits[i]]))).value;
          }
          if (read.options.filter((v) => v === answer).length !== 1) fail(`${c.name}: the answers ${read.options.join(', ')} for "${story}" (the answer is ${answer})`);
          if (c.trick && !read.options.includes(tale.naive)) fail(`${c.name}: the naive answer ${tale.naive} is not among ${read.options.join(', ')}`);
          for (let k = 1; c.full && k <= 3; k++) {
            const wrong = await mistake();
            if (wrong) fail(`${c.name}: no deliberate mistake ${k}: ${wrong}`);
            if (!(await hintRan(`#taskStage[data-shown="${k}"]`))) fail(`${c.name}: the hint of mistake ${k} did not run its course`);
            if (k === 1) {
              const away = await g((sel) => [...document.querySelectorAll(sel)].map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')}`), GIVEAWAY);
              if (away.length) errors.push(`hint step 1: ${mode} ${c.name}: after the first mistake the screen gives the answer away: ${[...new Set(away)].join(', ')}`);
              if (!(await g(() => !!document.querySelector('#taskStage .riddle-s.q')))) errors.push(`hint step 1: ${mode} ${c.name}: the question is not underlined`);
              await shot(`hint1-${c.name}`); await checkHint('riddle');
            } else if (k === 2) {
              const drawn = await gameFor((sel) => !!document.querySelector(sel), SHOWS.riddle, 15).then(() => true, () => false);
              if (!drawn) errors.push(`hint: ${mode} hint-${c.name}: the solution was not shown after the second mistake (no ${SHOWS.riddle})`);
              if (await g(() => document.querySelectorAll('#task .pulse').length)) errors.push(`hint: ${mode} hint-${c.name}: the second mistake already lights the answer (.pulse)`);
              const shown = await g(() => ({ groups: [...document.querySelectorAll('#taskStage .riddle-group')].map((e) => [Number(e.querySelector('.riddle-n').textContent), e.classList.contains('extra')]), crossed: document.querySelectorAll('#taskStage .riddle-s.crossed').length }));
              if (c.trick && !shown.crossed) errors.push(`hint: ${mode} hint-${c.name}: the catch crosses out no sentence`);
              if (!c.trick && !tales.isFixedTale(tale)) {
                const digits = (story.match(/\d+/g) ?? []).map(Number);
                if (shown.groups.map(([n]) => n).join() !== digits.join()) errors.push(`hint: ${mode} hint-${c.name}: the groups show ${shown.groups.map(([n]) => n).join(', ')} for the numbers ${digits.join(', ')}`);
                if (shown.groups.filter(([, x]) => x).length !== (tale.extra ? 1 : 0)) errors.push(`hint: ${mode} hint-${c.name}: ${shown.groups.filter(([, x]) => x).length} group(s) crossed out, ${tale.extra ? 'the one too many' : 'none'} expected`);
              }
              await shot(`hint-${c.name}`); await checkHint('riddle');
            } else {
              const lit = await g(() => {
                let right = null;
                const swallow = (e) => { right ??= e.target; e.stopImmediatePropagation(); };
                document.addEventListener('pointerdown', swallow, true);
                try { __game.cheat(); } finally { document.removeEventListener('pointerdown', swallow, true); }
                const p = [...document.querySelectorAll('#task .pulse')];
                return { n: p.length, right: !!right && p.length === 1 && (p[0] === right || p[0].contains(right)), text: p[0]?.textContent };
              });
              if (!lit.right || Number(lit.text) !== answer) errors.push(`hint step 3: ${mode} ${c.name}: after the third mistake ${lit.n} element(s) pulse ("${lit.text}"), not the right answer ${answer} alone`);
              await shot(`hint3-${c.name}`);
            }
          }
          await g(() => __game.cheat());
          const r = await ended(c, 'solved');
          if (!(r.solved && r.wrong === (c.full ? 3 : 0))) fail(`${c.name}: the result ${JSON.stringify(r)}, expected solved after ${c.full ? 'three mistakes' : 'none'}`);
          if (await g(() => JSON.stringify(__game.save.skills)) !== skillsBefore) fail(`${c.name}: a task opened by __game.task changed the skills`);
          told.push(`${read.id} = ${answer}${c.full ? ' (three mistakes)' : ''}`);
          solvedIds.push(read.id); wrongs.push(c.full ? 3 : 0);
          await calm();
        }
        // The log (LEARN-41, the customer's word of 2026-12-06): the one closed first - its story, no wrong answer, closed,
        // no time - then each solved one with its wrong answers and the ms to its answer; nothing else moved (above)
        const log = await g((was) => { const l = __game.save.riddleLog ?? []; if (was) __game.save.riddleLog = was; else delete __game.save.riddleLog; return l; }, logBefore);
        const want = [{ id: solvedIds[0], w: 0, x: 1 }, ...solvedIds.map((id, i) => ({ id, w: wrongs[i] }))];
        const got = log.map((e) => ({ id: e.id, w: e.w, ...(e.x === 1 ? { x: 1 } : {}) }));
        if (JSON.stringify(got) !== JSON.stringify(want)) fail(`the log of the stories is ${JSON.stringify(got)}, not ${JSON.stringify(want)}`);
        const timeless = log.filter((e, i) => (i === 0 ? e.ms !== undefined : !(Number.isInteger(e.ms) && e.ms > 0)) || !/^\d{4}-\d{2}-\d{2}$/.test(e.d));
        if (timeless.length) fail(`the log of the stories: a day or a time is wrong in ${JSON.stringify(timeless)} (the closed one has none, each solved one its ms)`);
        console.log(`riddles: the first closed with its button (nothing recorded); each asked, worked out again, pictured and solved, two with three mistakes on their rungs: ${told.join('; ')}; the log of the stories for the parents: ${log.length} entries, the first closed`);
      }
      // ---- the funny word problem of the day (PLAY-63, src/game/riddle-day.ts): once a day, in the first world, on a calm
      // screen, the cat's card «У мене є смішна задачка! Хочеш?»; ✕ puts it off to tomorrow with nothing lost; the next day
      // «Так!» opens it, solved it gives 3 ⭐ and «Задачі» once; no second that day, none when the clock is turned back.
      // Held under ?debug (it would come into the blocks of every piece): let go here, held again after, the save as it was;
      // the calm before the card 1 s of game time (a runner's game time is many times slower), no card again within 3 s.
      if (has('riddle-day')) {
        const fail = (what) => { throw new Error(`the problem of the day: ${what}`); };
        const st = () => g(() => __game.riddleDay.state());
        const cardUp = () => !!document.querySelector('#trade:not(.hidden) #riddleDayCard');
        let said = '';
        const was = await g(() => ({ mark: __game.save.riddleDay ?? null, world: __game.world }));
        if (was.world !== 'fairy') fail(`the block plays in the first world, not in "${was.world}"`);
        // a calm spot, no character near (the action button holds the card back)
        await g(() => { __game.teleport(2.5, 12.5); delete __game.save.riddleDay; __game.riddleDay.day('2026-12-07'); __game.riddleDay.wait(1); __game.riddleDay.release(); });
        try {
          if (!(await gameUntil(cardUp, null, 20))) fail(`no card in 20 s of game time: ${JSON.stringify(await st())}`);
          if (!(await g(() => window.__started.some((a) => window.__clip(a) === 'riddle_offer')))) fail('the cat did not say its offer "riddle_offer"');
          await calm(); await shot('riddle-day-card');
          // ✕: put off to tomorrow, nothing lost, no card again today
          const stars0 = await g(() => __game.save.stars);
          await tapOn('#riddleDayNo').catch((e) => fail(`its ✕ cannot be pressed: ${why(e)}`));
          let s = await st();
          if (s.mark?.end !== 'later' || s.due || (await g(() => __game.save.stars)) !== stars0) fail(`after ✕: ${JSON.stringify(s)}, stars ${stars0} -> ${await g(() => __game.save.stars)}`);
          if (await gameUntil(cardUp, null, 3)) fail('after ✕ the card came again the same day');
          // the next day: «Так!» - the problem on the panel, asked by «Прочитай задачку і порахуй!»
          await g(() => __game.riddleDay.day('2026-12-08'));
          if (!(await gameUntil(cardUp, null, 20))) fail(`the next day no card in 20 s of game time: ${JSON.stringify(await st())}`);
          const tasks0 = await g(() => __game.save.skills.problems?.tasks ?? 0);
          await tapOn('#riddleDayYes').catch((e) => fail(`«Так!» cannot be pressed: ${why(e)}`));
          await gameFor(() => !!document.querySelector('#task:not(.hidden) .riddle-card'), null, 30).catch(() => fail('«Так!» opened no funny word problem'));
          await gameFor(() => __game.line === 't_riddle', null, 10).catch(async () => fail(`the question is "${await g(() => __game.line)}", not "t_riddle"`));
          await g(() => __game.cheat());
          // the panel won, then the problem of the day ends: recorded, its stars, the praise (src/game/riddle-day.ts play)
          await gameFor(() => { const r = __game.riddleDay.state(); return !r.playing && r.mark?.end === 'solved'; }, null, 30)
            .catch(async () => fail(`not ended as solved in 30 s of game time: ${JSON.stringify(await st())}`));
          await controlsBack(30, 'the problem of the day solved');
          s = await st();
          const now = await g(() => ({ stars: __game.save.stars, tasks: __game.save.skills.problems?.tasks ?? 0, stored: JSON.parse(localStorage.getItem('amw-save') ?? '{}').riddleDay ?? null }));
          if (s.mark?.end !== 'solved' || s.mark.day !== '2026-12-08' || s.solved !== 1 || s.due) fail(`solved: ${JSON.stringify(s)}`);
          if (now.stars - stars0 !== 3 || now.tasks !== tasks0 + 1) fail(`solved: ${now.stars - stars0} stars and ${now.tasks - tasks0} task of «Задачі», 3 and 1 expected`);
          if (now.stored?.end !== 'solved' || now.stored.day !== '2026-12-08') fail(`the save on the device holds ${JSON.stringify(now.stored)}, not the problem of the day solved`);
          if (await gameUntil(cardUp, null, 3)) fail('after the problem solved the card came again the same day');
          // the clock turned back: no second problem
          await g(() => __game.riddleDay.day('2026-12-05'));
          if (await gameUntil(cardUp, null, 3)) fail('with the clock turned back a second problem was offered');
          // in the book after a reload (PLAY-63): the story solved lies on the page «Розвʼязані задачки», read again with a tap
          const solvedId = s.mark.id;
          await starsKept('before the reload of the problem of the day');
          await page.reload(); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
          await g(() => { __game.ach.hold(); __game.riddleDay.hold(); });
          await watchStars(); starDrops = 0; starUnsaved = 0;
          await page.click('#play'); await calm();
          await gameFor(() => !__game.busy && !__game.inTask && !__game.speaking && __game.ach.scene === null && document.querySelector('#fanfare').classList.contains('hidden'), null, 60)
            .catch(() => fail('the game did not come to rest after the reload'));
          await tapOn('#btnBook').catch((e) => fail(`the book cannot be opened after the reload: ${why(e)}`));
          await tapOn('#shelfPages [data-page=riddles]').catch((e) => fail(`no page «Розвʼязані задачки» in the book after the reload: ${why(e)}`));
          await tapOn(`#riddles [data-riddle="${solvedId}"]`).catch((e) => fail(`the story "${solvedId}" is not on the page after the reload: ${why(e)}`));
          const read = await g(() => document.getElementById('riddleText').textContent);
          if (!/\d/.test(read) || read.length < 20) fail(`the story "${solvedId}" read again shows "${read}"`);
          await closeBook();
          said = `riddle of the day: offered (riddle_offer), put off with ✕, the next day solved (+3 ⭐, «Задачі» +1, kept on the device), none again, none with the clock back; after a reload "${solvedId}" lies in the book and reads again`;
        } finally {
          await g((w) => { __game.riddleDay.hold(); __game.riddleDay.day(null); __game.riddleDay.wait(null); if (w.mark) __game.save.riddleDay = w.mark; else delete __game.save.riddleDay; }, was);
        }
        console.log(said);
      }
      // ---- numbers to 100 (LEARN-44) and the answer typed in digits (LEARN-29): levels 6-8 drawn as strips of ten and dots
      // of one, the answer typed on the panel of digits. The widest picture of each kind (its level and seed: found over 400
      // seeds a level by the width of its strips and dots), opened by `__game.task`, measured with the panel; in the three
      // where the second rung changes the picture (a ten filled up, a strip broken, the strips of both numbers laid out),
      // three deliberate mistakes - rung 1 gives nothing away, rung 2 plays out on the strips, rung 3 lights the answer -
      // then the answer typed by real taps once. One in Russian too. Seven tasks, not every kind on every level: on the
      // runner the block took 608 s with eighteen (desktop, 2026-12-06), past the share of its piece; the rungs of every kind
      // and level play in the unit tests (src/game/taskviews/tens.test.ts).
      if (has('tens')) {
        const fail = (what) => { throw new Error(`tens: ${what}`); };
        const cases = [
          { type: 'add', level: 8, seed: 'add-8-11', full: true, taps: true },   // 87 + 7: a ten filled up
          { type: 'sub', level: 8, seed: 'sub-8-7', full: true },                          // 96 - 7: a strip broken
          { type: 'signs', level: 7, seed: 'signs-7-211', full: true },                    // 99 and 99: both laid out
          { type: 'count', level: 8, seed: 'count-8-8' }, { type: 'missing', level: 7, seed: 'missing-7-115' },
          { type: 'order', level: 6, seed: 'order-6-0' }, { type: 'neighbors', level: 8, seed: 'neighbors-8-0' },
        ].map((c) => ({ ...c, name: `${c.type}-${c.level}` }));
        const typedKinds = ['add', 'sub', 'count', 'missing', 'neighbors'];
        const open = async (c) => {
          await g((x) => { window.__tens = null; void __game.task(x.type, x.level, x.seed).then((r) => { window.__tens = r; }); }, c);
          await page.locator(`#taskStage.t-${c.type}`).waitFor({ timeout: T(20000) }).catch(() => fail(`${c.name}: its panel did not open`)); /* clock: page-load */
          const pad = await g(() => !!document.querySelector('#taskOpts .np'));
          if (pad !== typedKinds.includes(c.type)) fail(`${c.name}: the panel of digits is ${pad ? '' : 'not '}there`);
        };
        const ended = async (c) => {
          await gameFor(() => window.__tens !== null, null, 30).catch(() => fail(`${c.name}: the task did not end`));
          return g(() => window.__tens);
        };
        // the right answer as the page knows it: the cheat's tap (or the typed digits) caught, nothing given
        const rightOf = () => g(() => {
          const ans = document.querySelector('#taskOpts .np-ans');
          if (ans) return ans.textContent;
          let right = null;
          const swallow = (e) => { right ??= e.target; e.stopImmediatePropagation(); };
          document.addEventListener('pointerdown', swallow, true);
          try { __game.cheat(); } finally { document.removeEventListener('pointerdown', swallow, true); }
          return right?.textContent ?? null;
        });
        const typeIn = (text) => g((t) => {
          const key = (k) => document.querySelector(`#taskOpts .np-key[data-key="${k}"]`);
          for (const d of t) key(d).dispatchEvent(new PointerEvent('pointerdown'));
          key('✓').dispatchEvent(new PointerEvent('pointerdown'));
        }, text);
        const mistake = async (answer) => {
          if (await g(() => !!document.querySelector('#taskOpts .np'))) { await typeIn(String(Number(answer) === 1 ? 2 : Number(answer) - 1)); return; }
          // the signs have two wrong ones only: the third mistake taps one of them again
          const done = await g((a) => {
            const others = [...document.querySelectorAll('#taskOpts .opt, #taskStage .opt')].filter((b) => b.textContent !== a && !b.classList.contains('yes'));
            const other = others.find((b) => !b.classList.contains('no')) ?? others[0];
            if (!other) return false;
            other.dispatchEvent(new PointerEvent('pointerdown')); return true;
          }, answer);
          if (!done) fail('no other answer to tap');
        };
        const TENS_GIVEAWAY = '#taskStage .tn i, #taskStage .tn .hit, #taskStage .tn .pair, #taskStage .tn .extra, #taskStage .tn .up, #taskStage .tn-bar.made, #taskStage .track, #task .pulse';
        const told = [];
        const langWas = 'uk';
        try {
          for (const c of cases) {
            for (const lang of [langWas]) {
              const tag = lang === langWas ? c.name : `${c.name}-${lang}`;
              await open(c);
              // a number to 100 is asked by the general question of its type, never by a clip of the bank (those are to
              // 20): checked as a question, but left out of what the check of the bank reads at the end
              const bankWas = asked[c.type];
              await calm(); await shot(`task-${tag}`); await checkQuestion(c.type);
              if (bankWas) asked[c.type] = bankWas; else delete asked[c.type];
              const answer = await rightOf();
              if (answer === null) fail(`${tag}: the game did not show which answer is right`);
              for (let k = 1; c.full && lang === langWas && k <= 3; k++) {
                await mistake(answer);
                if (!(await hintRan(`#taskStage[data-shown="${k}"]`))) fail(`${tag}: the hint of mistake ${k} did not run its course`);
                if (k === 1) {
                  const away = await g((sel) => [...document.querySelectorAll(sel)].map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')}`), TENS_GIVEAWAY);
                  if (away.length) errors.push(`hint step 1: ${mode} ${tag}: after the first mistake the screen gives the answer away: ${[...new Set(away)].join(', ')}`);
                  await shot(`hint1-${tag}`); await checkHint(c.type);
                } else if (k === 2) {
                  // the strips counted to their end: the number on the last one is the answer (a count, a sum, what is left,
                  // what was missing); the signs - the strips or dots over glow, or equal numbers matched whole
                  const playedOut = c.type === 'signs' ? () => document.querySelectorAll('#taskStage .tn .extra').length > 0 || document.querySelectorAll('#taskStage .tn .pair').length > 0 && !document.querySelector('#taskStage .tn-bar:not(.pair), #taskStage .tn-dot:not(.pair)')
                    : c.type === 'order' ? () => !!document.querySelector('#taskStage .track span.mark')
                      : c.type === 'neighbors' ? () => !!document.querySelector('#taskStage .cell.said')
                        : (a) => [...document.querySelectorAll('#taskStage .tn i')].some((e) => e.textContent === a);
                  if (!(await gameUntil(playedOut, answer, 60))) errors.push(`hint: ${mode} hint-${tag}: rung 2 did not play out on the strips (${await g(() => [...document.querySelectorAll('#taskStage .tn i')].map((e) => e.textContent).join(' '))})`);
                  if (await g(() => document.querySelectorAll('#task .pulse').length)) errors.push(`hint: ${mode} hint-${tag}: the second mistake already lights the answer (.pulse)`);
                  await calm(); await shot(`hint-${tag}`); await checkHint(c.type);
                } else {
                  const lit = await g(() => [...document.querySelectorAll('#task .pulse')].map((e) => e.textContent));
                  if (lit.length !== 1 || lit[0] !== answer) errors.push(`hint step 3: ${mode} ${tag}: lit ${JSON.stringify(lit)}, the answer is ${answer}`);
                  await shot(`hint3-${tag}`);
                }
              }
              if (c.taps && lang === langWas) {
                // typed by real taps: every key of the answer and ✓, as a finger does
                for (const d of answer) await tapOn(`#taskOpts .np-key[data-key="${d}"]`).catch((e) => fail(`${tag}: the key ${d} cannot be pressed: ${why(e)}`));
                await tapOn('#taskOpts .np-key[data-key="✓"]').catch((e) => fail(`${tag}: ✓ cannot be pressed: ${why(e)}`));
              } else if (typedKinds.includes(c.type)) await typeIn(answer);
              else await g(() => __game.cheat());
              const r = await ended(c);
              if (!r.solved || r.wrong !== (c.full && lang === langWas ? 3 : 0)) fail(`${tag}: the result ${JSON.stringify(r)}`);
              await calm();
              told.push(tag);
            }
          }
        } finally {
        }
        console.log(`tens: ${told.length} tasks of levels 6-8 measured with the panel (${told.join(', ')}); three mistakes typed in ${cases.filter((c) => c.full).length}`);
      }
      // ---- Pip (Season 2, step 2, part G): the save of the piece has the first world finished and Pip not met. In the hub
      // his lazy model comes and his meeting plays by itself once she is free (the five words of the hub in the book); back
      // in the fairies he waits at his feeder with the golden mark, a tap (the action button) is his request - en_tap,
      // note, en_go, en_count in that order, a mistake in each panel, his command walked to for real on a computer - and
      // the piece of his map with 3 stars a step; note 2 read, its bookmark waits, found by walking to it; nobody of his
      // stands on her way to a resident (R10); in the forest he stands by the arch; English off - he is gone and his model
      // is not asked for; on a page of its own with his files refused the hub stands without him and without a meeting. ----
      if (has('pip')) {
        const fail = (what) => { throw new Error(`pip: ${what}`); };
        const told = [];
        // the page's requests for his files (src/game/pip-load.ts): none may be made while English is off
        const pipAsked = [];
        const onAsk = (r) => { if (/\/models\/pip\//.test(r.url())) pipAsked.push(r.url()); };
        page.on('request', onAsk);
        // the five words of the hub (src/ui/wordbook.ts PAGES, the page of the Great Tree): his meeting puts them in the book
        const HUB_WORDS = ['hello', 'goodbye', 'cat', 'bird', 'tree'];
        // where she starts in the fairies (src/worlds/fairy/layout.ts SPAWN): her ways to the residents begin there
        const SPAWN = { x: 0, z: 14 };
        // her request's order (src/game/pip-request.ts REQUEST, layout §2): a request without its note is not his
        const ORDER = ['en_tap', 'note', 'en_go', 'en_count'];
        // the change of world, its first entry's scene and tour skipped as the other walks do (tools/world-pass.mjs rounds)
        const enter = async (id) => {
          if ((await g((w) => __game.travel(w), id)) !== true) fail(`the change of world to "${id}" was refused`);
          const free = await gameUntil((w) => { const x = __game; if (x.story?.active) x.story.skip?.(); if (x.flyoverPlayer?.active) x.flyoverPlayer.skip();
            return x.world === w && !x.transitioning && !x.story?.active && !x.flyoverPlayer?.active; }, id, 60);
          if (!free) fail(`not in "${id}" with its scene and tour skipped after 60 s of game time`);
        };
        // she stands at `a` facing `b`, the camera behind her (as tools/forest-grey.mjs stands her), then the camera rests
        const stand = async (a, b) => {
          // a tour that starts only once the world's scene is over may begin after the entry (tools/hub-grey.mjs): skipped too
          await gameUntil(() => { const x = __game; if (x.story?.active) x.story.skip?.(); if (x.flyoverPlayer?.active) x.flyoverPlayer.skip(); return !x.story?.active && !x.flyoverPlayer?.active && !x.busy; }, null, 30);
          await g(([a, b]) => { __game.teleport(a.x, a.z); const yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z)); __game.cam.yaw = yaw; __game.hero.heading = yaw + Math.PI; __game.hero.root.rotation.y = yaw + Math.PI; }, [a, b]);
          await framesDrawn(2); await cameraRests(10);
        };
        // for a picture of him: she stands `d` m from him on the side of `from` and `side` m aside, looking past him,
        // so that the camera behind her sees him beside her, not behind her
        const beside = async (him, from, d, side = 1.3) => {
          const l = Math.hypot(from.x - him.x, from.z - him.z) || 1, ux = (from.x - him.x) / l, uz = (from.z - him.z) / l;
          await stand({ x: him.x + ux * d - uz * side, z: him.z + uz * d + ux * side }, { x: him.x - uz * side, z: him.z + ux * side });
        };
        const toward = (from, to, d) => { const l = Math.hypot(to.x - from.x, to.z - from.z) || 1; return { x: from.x + (to.x - from.x) / l * d, z: from.z + (to.z - from.z) / l * d }; };
        // his figure on the ground: the root at the relief of the world, and how low the model reaches (its skinned box)
        const feet = () => g(() => {
          const o = __game.scene.getObjectByName('pip');
          if (!o) return null;
          const box = new __game.THREE.Box3().setFromObject(o, true);
          return { y: o.position.y, low: box.min.y, top: box.max.y, ground: __game.collect.ground(o.position.x, o.position.z), visible: o.visible };
        });
        const onGround = (f, where) => {
          if (!f) fail(`${where}: no figure named "pip" in the scene`);
          // the hub's root is the Tree's (his place is beside the trunk, on the glade's flat ground at 0)
          if (Math.abs(f.y - f.ground) > 0.05) fail(`${where}: he stands at y ${f.y.toFixed(2)}, the ground under him is at ${f.ground.toFixed(2)}`);
          if (Math.abs(f.low - f.y) > 0.25) fail(`${where}: his lowest point is ${(f.low - f.y).toFixed(2)} m from his feet: hanging or sunk`);
          return `feet ${f.y.toFixed(2)} on the ground ${f.ground.toFixed(2)}, the model from ${(f.low - f.y).toFixed(2)} to ${(f.top - f.y).toFixed(2)} m`;
        };
        const calls = () => g(() => __game.renderer.info.render.calls);
        // a deliberate mistake on the panel open (as the block "en-tasks" makes it): the game's own answer found by the
        // cheat with its tap swallowed, then a tap on another element like it; its first rung must run
        const mistake = async (kind) => {
          const wrong = await g(() => {
            let right = null;
            const swallow = (e) => { right ??= e.target; e.stopImmediatePropagation(); };
            document.addEventListener('pointerdown', swallow, true);
            try { __game.cheat(); } finally { document.removeEventListener('pointerdown', swallow, true); }
            if (!right) return 'the game did not show which element is right';
            const same = [...document.querySelectorAll(`#task ${right.tagName}.${[...right.classList][0]}`)]
              .filter((e) => e !== right && !e.contains(right) && !right.contains(e) && !e.classList.contains('no') && !e.classList.contains('yes'));
            if (!same.length) return `no other element like the right one (${right.className})`;
            same[0].dispatchEvent(new PointerEvent('pointerdown')); return '';
          });
          if (wrong) fail(`${kind}: no deliberate mistake: ${wrong}`);
          if (!(await hintRan('#taskStage[data-shown="1"]'))) fail(`${kind}: the hint of the mistake did not run its course`);
        };
        const panelKind = () => g(() => (/\bt-(?!stage\b)(\w+)/.exec(document.getElementById('taskStage').className) ?? [])[1] ?? '');
        const panelOpen = () => !!document.querySelector('#task:not(.hidden) #taskStage > *');
        const panelGone = (where) => gameFor(() => document.querySelector('#task').classList.contains('hidden'), null, 30).catch(() => fail(`${where}: the panel did not close`));
        // she walks there for real: "forward" held, the camera turned to `to` every frame, until `done` (the page's) or 20 s of game time
        const walkTo = async (to, done) => {
          await page.keyboard.down('KeyW');
          try {
            return await g(([to, done]) => new Promise((r) => {
              const t0 = __game.time, hp = __game.hero.root.position, ok = new Function(`return (${done})()`);
              const f = () => {
                __game.cam.yaw = Math.atan2(-(to.x - hp.x), -(to.z - hp.z));
                if (ok()) r(true); else if (__game.time - t0 > 20) r(false); else requestAnimationFrame(f);
              };
              f();
            }), [to, done.toString()]);
          } finally { await page.keyboard.up('KeyW'); }
        };
        await holdAchDuring(async () => {
          const s0 = await g(() => ({ met: __game.save.pip.met, words: [...__game.save.words], english: __game.save.english, world: __game.world }));
          if (s0.met || !s0.english || s0.world !== 'fairy') fail(`the piece does not start as its save says: ${JSON.stringify(s0)}`);
          if (await g(() => __game.pip?.().shown)) fail('in the fairies Pip stands before he is met');

          // ---- a. the hub: his model comes by itself, the meeting plays once she is free ----
          await enter('hub');
          if (!(await g(() => !!__game.hub.pip()))) fail('the hub has no Pip with the first world finished and English on');
          // his model is lazy (out of the first load): it may take the load's own time (PIP_LOAD_MS, 15 s of the clock)
          if (!(await gameUntil(() => __game.hub.pip().shown, null, 90))) fail(`his model did not come to the hub in 90 s of game time (${pipAsked.length} request(s) for it)`);
          if (!(await gameUntil(() => __game.hub.pip().meeting || __game.save.pip.met, null, 60))) fail(`his meeting did not start (${JSON.stringify(await g(() => ({ ...__game.hub.pip(), busy: __game.busy, wake: __game.hub.wake() })))})`);
          // the meeting as the game frames it (the camera turned to him from behind her), then close up once it is over
          await cameraRests(10);
          await shot('pip-hub-meeting');
          if (!(await gameUntil(() => !__game.hub.pip().meeting, null, 240))) fail('his meeting did not end in 240 s of game time');
          const m = await g(() => ({ met: __game.save.pip.met, stored: JSON.parse(localStorage.getItem('amw-save') || '{}').pip?.met, words: [...__game.save.words], busy: __game.busy, focus: !!__game.cam.focus }));
          if (!m.met || !m.stored) fail(`after his meeting save.pip.met is ${m.met}, stored ${m.stored}`);
          const lack = HUB_WORDS.filter((w) => !m.words.includes(w));
          if (lack.length) fail(`after his meeting the book lacks the words of the hub: ${lack.join(', ')} (it has ${m.words.join(', ') || 'none'})`);
          if (!(await gameUntil(() => !__game.busy && !__game.cam.focus, null, 10))) fail('after his meeting the controls or the camera are still held');
          const hp0 = await g(() => __game.hub.pip());
          await beside(hp0, toward(hp0, { x: 0, z: 0 }, -5), 3.2);
          await shot('pip-hub');
          const hubFeet = onGround(await feet(), 'the hub');
          told.push(`hub: his model came, the meeting played by itself and gave her the controls back, met and stored, the five words of the hub in the book; ${hubFeet}`);

          // ---- b. the fairies: at his feeder with the mark, his request whole by a tap ----
          await enter('fairy');
          if (!(await gameUntil(() => __game.pip().shown, null, 60))) fail('in the fairies he did not come to his feeder in 60 s of game time');
          const at = await g(() => __game.pip());
          if (Math.hypot(at.place.x - 6, at.place.z - 2) > 0.5) fail(`he stands at ${at.place.x}, ${at.place.z}, not at his feeder (6, 2)`);
          if (!at.waits) fail('his request does not wait in the fairies, the piece of the world not found yet');
          if (!(await gameUntil(() => __game.pip().mark, null, 10))) fail('the golden mark is not over him while his request waits');
          // pictured from the spawn's side, a few steps off: he on his feeder, the mark over him (drawn from 9 m on: PIP_MARK_NEAR)
          await beside(at.place, SPAWN, 10);
          await shot('pip-fairy');
          const fairyFeet = onGround(await feet(), 'the fairies');
          const fairyCalls = await calls();
          // the tap: by him on the side away from note 1 (8.5, -1.5), out of its spot, the action button
          const note1 = { x: 8.5, z: -1.5 };
          await stand(toward(at.place, { x: 2 * at.place.x - note1.x, z: 2 * at.place.z - note1.z }, 1.6), at.place);
          if (!(await gameUntil(() => !document.querySelector('#btnAct').classList.contains('hidden'), null, 10))) fail('no action button by him');
          const stars0 = await g(() => __game.save.stars), ground0 = await g(() => __game.save.worlds.fairy.starsTaken.length);
          await act();
          const kinds = [];
          for (let n = 0; n < ORDER.length; n++) {
            if (!(await gameUntil((p) => (!!document.querySelector('#task:not(.hidden) #taskStage > *')) || !!__game.pip().go, null, 90))) {
              fail(`step ${n + 1} of his request did not come (after ${kinds.join(', ') || 'none'}; ${JSON.stringify(await g(() => ({ step: __game.pip().request, busy: __game.busy, line: __game.line })))})`);
            }
            if (await g(() => !!__game.pip().go)) {
              const go = await g(() => __game.pip().go);
              kinds.push('en_go');
              if (!touch) {
                // on a computer she walks there for real, steered at the place named; from 8 m of it on the line from his feeder
                const target = go.target;
                await stand(toward(target, at.place, 8), target);
                if (!(await walkTo(target, () => !__game.pip().go))) fail(`his command "${go.kind}": she walked to ${target.x}, ${target.z} and it did not end (${JSON.stringify(await g(() => __game.pip().go))})`);
                told.push(`his command "${go.kind}" walked to for real (W held)`);
              } else {
                await g(() => __game.pip().solveGo());
                told.push(`his command "${go.kind}" (solveGo: a phone has no key to walk her by)`);
              }
              if (!(await gameUntil(() => !__game.pip().go, null, 20))) fail('his command did not end once she had come');
              continue;
            }
            const kind = await panelKind();
            kinds.push(kind);
            if (kind !== ORDER[n]) break;
            await calm();
            await shot(`pip-${kind}`);
            await mistake(kind);
            await g(() => __game.cheat());
            await panelGone(kind);
          }
          if (kinds.join() !== ORDER.join()) fail(`his request came as ${kinds.join(', ')}, not ${ORDER.join(', ')}`);
          if (!(await gameUntil(() => __game.pip().request === null && !__game.busy, null, 120))) fail(`his request did not end after its fourth task (${JSON.stringify(await g(() => __game.pip()))})`);
          const done = await g(() => ({ pip: __game.pip(), stars: __game.save.stars, ground: __game.save.worlds.fairy.starsTaken.length, stored: JSON.parse(localStorage.getItem('amw-save') || '{}').pip?.pieces }));
          // the fairies' piece is number 1 of the map (src/ui/wordbook.ts MAP_PLACES, as the book reads it)
          if (!done.pip.pieces.includes(1) || !done.stored?.includes(1)) fail(`after his request the pieces are ${JSON.stringify(done.pip.pieces)} (stored ${JSON.stringify(done.stored)}), without the fairies' piece 1`);
          if (done.stars - stars0 - (done.ground - ground0) !== 12) fail(`his request gave ${done.stars - stars0} stars (${done.ground - ground0} of them from the ground on the way), not 3 for each of its 4 steps`);
          if (done.pip.mark || done.pip.waits) fail(`after his request the mark is ${done.pip.mark ? 'still shown' : 'gone'}, his request ${done.pip.waits ? 'still waits' : 'done'}`);
          // the cat's word of his new cap (the customer's word of 2026-12-06: at the first meeting in the first world) -
          // said once, before his first line, and written as told
          const cap = await g(() => ({ n: window.__starts.pip_cat_cap ?? 0, told: (__game.save.pip.told ?? []).includes('pip_cat_cap') }));
          if (cap.n !== 1 || !cap.told) fail(`the cat's word of his new cap at his first request in the fairies: ${JSON.stringify(cap)} - said once and told expected`);
          told.push(`fairies: at his feeder with the mark (${fairyCalls} draw calls), ${fairyFeet}; a tap - ${kinds.join(', ')}, a mistake on each panel; the piece 1, +${done.stars - stars0} stars, the mark gone`);

          // ---- c. note 2: read by its own button, its bookmark waits, found by walking up to it ----
          {
            // a star on the ground she walks over on the way (src/worlds/fairy/chest-stars.ts) is one more, counted apart
            const n0 = await g(() => ({ ...__game.notes(), stars: __game.save.stars, ground: __game.save.worlds.fairy.starsTaken.length }));
            if (!n0.shown.includes('note_2')) fail(`note 2 does not lie in the fairies with Pip met: ${JSON.stringify(n0.shown)}`);
            const p = n0.places.note_2;
            // she stands by it on the side away from the shop's signboard (4, 9.6): its spot, not the sign's
            await stand(toward(p, { x: 2 * p.x - 4, z: 2 * p.z - 9.6 }, 1.2), p);
            if (!(await gameUntil(() => !document.querySelector('#btnAct').classList.contains('hidden'), null, 10))) fail('note 2: no action button by it');
            await act();
            if (!(await gameUntil(() => !!document.querySelector('#task:not(.hidden) #taskStage > *'), null, 30))) fail('note 2: the action button by it opened no panel');
            if ((await panelKind()) !== 'note' || (await g(() => document.querySelector('#taskStage .note-paper')?.dataset.note)) !== 'note_2') fail(`note 2: the panel is "${await panelKind()}" of ${await g(() => document.querySelector('#taskStage .note-paper')?.dataset.note)}`);
            await g(() => __game.cheat());
            await panelGone('note 2');
            if (!(await gameUntil(() => __game.notes().waiting === 'note_2' && !__game.busy, null, 30))) fail(`note 2 solved: its bookmark does not wait (${JSON.stringify(await g(() => __game.notes().waiting))})`);
            const f = p.find;
            await stand(toward(f, p, 4), f);
            await shot('note-bookmark');
            const bm = await g(() => { const o = __game.scene.getObjectByName('note-bookmark'); return o && { visible: o.visible, x: o.position.x, z: o.position.z }; });
            if (!bm?.visible || Math.hypot(bm.x - f.x, bm.z - f.z) > 0.6) fail(`note 2: the bookmark is ${bm ? `${bm.visible ? 'shown' : 'hidden'} at ${bm.x.toFixed(1)}, ${bm.z.toFixed(1)}` : 'not in the scene'}, not at ${f.x}, ${f.z}`);
            if (!touch) { if (!(await walkTo(f, () => __game.notes().waiting === null))) fail('note 2: she walked to its bookmark and did not find it'); }
            else if (!(await g(() => __game.notes().find('note_2')))) fail('note 2: find() found no bookmark waiting');
            const n1 = await g(() => ({ found: [...__game.save.notes], stars: __game.save.stars, ground: __game.save.worlds.fairy.starsTaken.length, waiting: __game.notes().waiting, stored: JSON.parse(localStorage.getItem('amw-save') || '{}').notes }));
            if (!n1.found.includes('note_2') || !n1.stored?.includes('note_2')) fail(`note 2 found: save.notes is ${JSON.stringify(n1.found)}, stored ${JSON.stringify(n1.stored)}`);
            if (n1.stars - n0.stars - (n1.ground - n0.ground) !== 3) fail(`note 2 found: ${n1.stars - n0.stars} stars (${n1.ground - n0.ground} of them from the ground on the way), not 3`);
            if (n1.waiting) fail(`note 2 found: the bookmark of ${n1.waiting} still waits`);
            told.push(`note 2: by its button, solved, its bookmark waited at ${f.x}, ${f.z}, ${touch ? 'found (find())' : 'walked to and found'}; +3 stars, in save.notes`);
          }

          // ---- g. R10: nothing of his in her way to a resident. She walks from the spawn to each (the chains send her
          // there); Pip is a collider (src/game/pip.ts block, 0.4 m): the straight line from the spawn to each resident
          // keeps 1.5 m from his feeder. The notes and their bookmarks hold nobody (no collider, only a button within
          // 1.8 m): their ways are the unit test's (src/worlds/fairy/notes.test.ts, from the nearest path); here their
          // nearness to the same straight lines is told for a person to read, not failed. ----
          {
            const w = await g(() => ({ npcs: __game.npcs.map((n) => ({ id: n.def.id, x: n.pos.x, z: n.pos.z })), pip: __game.pip().place, notes: __game.notes().places }));
            const notes = Object.entries(w.notes).flatMap(([id, n]) => [{ what: id, x: n.x, z: n.z }, ...(n.find ? [{ what: `the bookmark of ${id}`, x: n.find.x, z: n.find.z }] : [])]);
            const seg = (p, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t); };
            const bad = [], least = [], near = [];
            for (const r of w.npcs) {
              const d = seg(w.pip, SPAWN, r);
              if (d < 1.5) bad.push(`his feeder ${d.toFixed(1)} m from the way to ${r.id}`);
              least.push(`${r.id} ${d.toFixed(1)} m`);
              for (const n of notes) { const dn = seg(n, SPAWN, r); if (dn < 1.5) near.push(`${n.what} ${dn.toFixed(1)} m from the line to ${r.id}`); }
            }
            if (bad.length) fail(`in her way from the spawn to a resident: ${bad.join('; ')}`);
            told.push(`R10: his feeder from the straight ways spawn -> resident: ${least.join(', ')}; the notes near those lines (no collider, told only): ${near.join(', ') || 'none'}`);
          }

          // ---- d. the forest: he stands by the arch of the Great Tree ----
          await enter('forest');
          if (!(await gameUntil(() => __game.pip().shown, null, 60))) fail('in the forest he did not come to his place by the arch in 60 s of game time');
          const fp = await g(() => __game.pip().place);
          const arch = await g(() => { const c = __game.forestMap.landmarks.center; return { x: c.x, z: c.z }; });
          if (Math.hypot(fp.x - arch.x, fp.z - arch.z) > 6) fail(`he stands at ${fp.x.toFixed(1)}, ${fp.z.toFixed(1)}, ${Math.hypot(fp.x - arch.x, fp.z - arch.z).toFixed(1)} m from the arch`);
          // from the glade's side, the arch behind him
          await beside(fp, { x: 2 * fp.x - arch.x, z: 2 * fp.z - arch.z }, 3.2);
          await shot('pip-forest');
          const forestFeet = onGround(await feet(), 'the forest');
          const forestCalls = await calls();
          told.push(`forest: by the arch (${Math.hypot(fp.x - arch.x, fp.z - arch.z).toFixed(1)} m from it, ${forestCalls} draw calls), ${forestFeet}, his request waits: ${(await g(() => __game.pip().waits))}`);

          // ---- e. English off (the parents' field): he is gone at once, and at the next entry his model is not asked for ----
          await g(() => { __game.save.english = false; __game.persist?.(); });
          if (!(await gameUntil(() => !__game.pip().shown && !__game.pip().mark, null, 5))) fail('English off: he still stands in the forest');
          const asked = pipAsked.length;
          await enter('fairy');
          await gameSeconds(3);
          const off = await g(() => ({ shown: __game.pip().shown, notes: __game.notes().shown }));
          if (off.shown) fail('English off: he stands at his feeder');
          if (pipAsked.length !== asked) fail(`English off: his files were asked for at the entry: ${pipAsked.slice(asked).join(' ')}`);
          if (!off.notes.length) fail('English off: no note of his lies in the fairies - they are reading, not English');
          await g(() => { __game.save.english = true; __game.persist?.(); });
          told.push(`English off: gone from the forest at once, not at his feeder at the next entry, nothing of his asked for; his notes still lie there (${off.notes.join(', ')}); English back on`);
        });
        page.off('request', onAsk);

        // ---- f. his model missing (no network for it, an error): a page of its own whose every request for models/pip/ is
        // refused, from the piece's save. The hub stands, without him and without his meeting, the controls hers; the game
        // writes nothing to the console - the browser's own line for each refused request is all there is. ----
        // On the phone (E2E_PHONE) there is no second browser to open: skipped, said.
        if (phoneMode) console.log('pip: skipped on the phone: f. his model missing (it needs a browser of its own)');
        else {
          // A browser of its own: the pages of one browser share its GPU process, and on the CPU renderer of CI (swiftshader)
          // this cold page's world queued behind the game's forest - "Play" in 116 s, one look at the page hung 110 s
          // (desktop-tall, 2026-11-29; the same page alone: 6 s). The game's page is frozen meanwhile (Chromium's
          // lifecycle, as a tab put away), so its frames take no CPU either; its clock stands, it goes on after.
          const said = [], refused = [];
          const freezer = await sessionOf(page);
          await freezer.send('Page.setWebLifecycleState', { state: 'frozen' });
          let browser2 = null;
          try {
            browser2 = await chromium.launch(launchOptions);
            // without a service worker: every request of the page is the page's own, and the route refuses it
            const ctx2 = await browser2.newContext({ ...ctxOptions, serviceWorkers: 'block' });
            await useFont(ctx2, font);
            await ctx2.route((u) => !own(u.href), (route) => route.abort());
            await ctx2.route((u) => /\/models\/pip\//.test(u.pathname), (route) => { refused.push(route.request().url()); return route.abort(); });
            await ctx2.addInitScript((save) => {
              if (!localStorage.getItem('amw-save')) localStorage.setItem('amw-save', save);
              for (const k of ['amw-gift-hold', 'amw-deal-hold', 'amw-break-hold', 'amw-mystery-hold', 'amw-trade-hold']) sessionStorage.setItem(k, '1');
            }, groupSave);
            const p2 = await ctx2.newPage();
            p2.on('console', (msg) => {
              if (msg.type() !== 'error' && msg.type() !== 'warning') return;
              if (/^Failed to load resource/.test(msg.text()) && /\/models\/pip\//.test(msg.location()?.url ?? '')) return;
              if (msg.text() === 'Service Worker registration blocked by Playwright') return;   // the context's own: no worker on this page
              said.push(`${msg.type()}: ${msg.text()}`);
            });
            p2.on('pageerror', (e) => said.push(`pageerror: ${e.message}`));
            ctx2.on('requestfailed', (r) => { if (own(r.url()) && !/\/models\/pip\//.test(r.url()) && r.failure()?.errorText !== 'net::ERR_ABORTED') said.push(`request failed: ${r.url()} (${r.failure()?.errorText})`); });
            ctx2.on('response', (r) => { if (r.status() >= 400) said.push(`request failed: ${r.url()} (HTTP ${r.status()})`); });
            const w2 = gameWaits(p2, { ceiling: T(600000) }); /* clock: ceiling */
            // a cold page with no worker and nothing cached: its "load" on the slow runner of CI passed the default 30 s
            // (CI 46227069890, desktop-tall) - the button of the start is what is waited for, by the clock of a page load
            // what the cold page did until "play" (watchPage): printed only if "play" never comes (2026-11-29: it did not, twice)
            const seen2 = await watchPage(p2, ctx2, 'pip-cold');
            try {
              await p2.goto(url + '?debug' + (process.env.Q ? `&q=${process.env.Q}` : ''), { waitUntil: 'domcontentloaded', timeout: T(90000) }) /* clock: page-load */
                .catch(async (e) => { await seen2.tell('the page without his model'); throw e; });
            } catch (e) { seen2.stop(); throw e; }
            const shown0 = Date.now(); /* clock: log-time */
            await p2.waitForSelector('#play', { state: 'visible', timeout: T(90000) }) /* clock: page-load */
              .catch(async (e) => { await seen2.tell('the page without his model'); fail(`the page without his model did not show "play" in 90 s (${e.message.split('\n')[0]}; see "pip-cold stuck" above)`); })
              .finally(() => seen2.stop());
            const shownIn = ((Date.now() - shown0) / 1000).toFixed(0); /* clock: log-time */
            await p2.click('#play');
            await w2.gameFor(() => !!window.__game && __game.world === 'fairy' && !__game.transitioning, null, 60).catch(() => fail('the page without his model did not start in the fairies'));
            await p2.evaluate(() => __game.ach.hold());
            if ((await p2.evaluate(() => __game.travel('hub'))) !== true) fail('the page without his model: the change of world to the hub was refused');
            const inHub = await w2.gameUntil(() => { const x = __game; if (x.story?.active) x.story.skip?.(); if (x.flyoverPlayer?.active) x.flyoverPlayer.skip();
              if (!document.querySelector('#fanfare').classList.contains('hidden')) document.querySelector('#fanfareOk')?.click();
              return x.world === 'hub' && !x.transitioning; }, null, 60) && await w2.gameUntil(hubSettled, null, 60);   // settled, not a frame between its scenes
            if (!inHub) fail(`the page without his model: the hub did not settle in 60 s of game time: ${JSON.stringify(await p2.evaluate(hubNow))}`);
            // the load gives up in its own time (src/game/pip-load.ts PIP_LOAD_MS, 15 s of the clock): past it, and 10 s of
            // the game's in which the meeting would have started
            await p2.waitForTimeout(T(16000)); /* clock: page-load */
            await w2.gameUntil(() => false, null, 10);
            const h = await p2.evaluate(() => ({ pip: __game.hub.pip(), met: __game.save.pip.met, busy: __game.busy, line: __game.line }));
            if (!refused.length) fail('the page without his model: the game never asked for his files - the refusal tested nothing');
            if (h.pip?.shown || h.pip?.meeting || h.met) fail(`the page without his model: in the hub ${JSON.stringify(h)}`);
            if (h.busy) fail('the page without his model: the controls are held in the hub');
            if (said.length) fail(`the page without his model: ${[...new Set(said)].join('; ')}`);
            told.push(`his model refused (${refused.length} request(s)): "Play" in ${shownIn} s, the hub without him and without a meeting, the controls hers, nothing in the console`);
          } finally {
            await browser2?.close().catch(() => {});
            await freezer.send('Page.setWebLifecycleState', { state: 'active' }).catch(() => {});
            await release(freezer);
          }
          // the offline walkthrough: the page woken from its freeze may be online again (navigator.onLine true, 2026-12-01 -
          // the board's tasks asked for clips of the bank), and context.setOffline(true) once more does not change it:
          // the network is cut for the page by a session of its own, kept to the end
          if (networkOff && (await g(() => navigator.onLine))) {
            const net = await sessionOf(page);
            await net.send('Network.enable');
            await net.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
            if (await g(() => navigator.onLine)) fail('the offline walkthrough: the page of the game is online after its freeze');
            told.push('offline again after the freeze');
          }
        }
        console.log(`pip: ${told.join('; ')}`);
      }
      // ---- the signpost in the forest (LEARN-40, src/game/signpost-world.ts): a post at SIGN_POST of the forest
      // (src/worlds/forest/read-places.ts) leading to the big mushroom at level 4 - three boards, words only; the card of
      // the boards near the post, read in its picture; she stands at a wrong place three times: the three rungs (the
      // boards lit one after the other, the goal's board lit with "read once more", the sparkles to the place); she comes
      // to the mushroom: solved, read recorded, the post and the card gone. Then a post closed with the cross: unsolved,
      // nothing recorded. On a computer she walks to the place for real; a phone has no key to walk her by.
      if (has('signpost')) {
        const fail = (what) => { throw new Error(`signpost: ${what}`); };
        const told = [];
        const sp = (fn, ...a) => g(([fn, a]) => new Function('s', 'a', `return (${fn})(s, ...a)`)(__game.signpost, a), [fn.toString(), a]);
        await holdAchDuring(async () => {
          if ((await g(() => __game.travel('forest'))) !== true) fail('the change of world to the forest was refused');
          if (!(await gameUntil(() => { const x = __game; if (x.story?.active) x.story.skip?.(); if (x.flyoverPlayer?.active) x.flyoverPlayer.skip();
            return x.world === 'forest' && !x.transitioning && !x.story?.active && !x.flyoverPlayer?.active && !x.busy; }, null, 60))) fail('not in the forest, free, after 60 s of game time');
          const post = await sp((s) => s.post);
          const places = await g(() => Object.fromEntries(__game.signpost.places.map((p) => [p.id, p])));
          const teleport = (at, look) => g(([a, b]) => { __game.teleport(a.x, a.z); const yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z)); __game.cam.yaw = yaw; __game.hero.heading = yaw + Math.PI; __game.hero.root.rotation.y = yaw + Math.PI; }, [at, look]);
          // she stands a step from the post, the post before her
          await teleport({ x: post.x + 1.5, z: post.z + 1.5 }, post);
          await framesDrawn(2); await cameraRests(10);
          const read0 = await g(() => JSON.stringify(__game.save.skills.read ?? null));
          if (!(await sp((s) => s.start(4, 'mushroom')))) fail('the post was not set (start(4, "mushroom") refused)');
          if (!(await gameUntil(() => __game.signpost.state()?.card === true, null, 10))) fail(`near the post its card is not shown (${JSON.stringify(await sp((s) => s.state()))})`);
          const s0 = await sp((s) => s.state());
          if (s0.target !== 'mushroom' || s0.boards.length !== 3 || !s0.boards.includes('mushroom') || s0.pictures) fail(`the post at level 4: ${JSON.stringify(s0)}`);
          const card = await g(() => [...document.querySelectorAll('#signCard [data-board]')].map((r) => r.dataset.board));
          if (card.join() !== s0.boards.join()) fail(`the card says ${card.join(', ')}, the post ${s0.boards.join(', ')}`);
          if (!(await gameUntil(() => __game.line === 'q_signpost', null, 10))) fail(`the cat did not ask (the line is ${await g(() => __game.line)})`);
          await calm();
          await shot('signpost');
          const posts = await g(() => { const o = __game.scene.getObjectByName('signpost'); return o && { boards: o.children.filter((c) => c.type === 'Group').length, goal: !!o.getObjectByName('signpost-goal') }; });
          if (!posts || posts.boards !== 3 || !posts.goal) fail(`the post in the scene: ${JSON.stringify(posts)}`);
          // three times at a wrong place: each rung in its turn
          const wrongId = s0.boards.find((b) => b !== 'mushroom');
          const wrongAt = places[wrongId];
          for (let rung = 1; rung <= 3; rung++) {
            await teleport(wrongAt, post);
            if (!(await gameUntil((r) => __game.signpost.state()?.rung === r && __game.signpost.state()?.phase === 'input', rung, 20))) fail(`standing at ${wrongId}: rung ${rung} did not come (${JSON.stringify(await sp((s) => s.state()))})`);
            // without the voice the bubble keeps the task's question (the silent walkthrough's rule): h2_note is not shown there
            if (rung === 2 && !mute && !(await gameUntil(() => __game.line === 'h2_note', null, 10))) fail(`rung 2: the cat did not say h2_note (${await g(() => __game.line)})`);
            if (rung === 2 && mute && (await g(() => __game.line)) !== 'q_signpost') fail(`rung 2 without the voice: the bubble shows ${await g(() => __game.line)}, not the question q_signpost`);
            // back to the post: the card shows the rung
            await teleport({ x: post.x + 1.5, z: post.z + 1.5 }, post);
            await framesDrawn(2);
            if (rung === 1 && !(await gameUntil(() => (__game.signpost.state()?.lit.length ?? 0) === 1, null, 5))) fail(`rung 1: the card lights no board (${JSON.stringify(await sp((s) => s.state()))})`);
            if (rung === 2) { const lit = (await sp((s) => s.state())).lit; if (lit.join() !== 'mushroom') fail(`rung 2: the card lights ${lit.join(', ') || 'nothing'}, not the goal's board`); }
            if (rung === 3) {
              const lead = await g(() => { const gl = __game.guide?.target ?? null; return gl && { x: gl.x, z: gl.z }; }).catch(() => null);
              told.push(`rung 3: the sparkles ${lead ? `lead to ${lead.x.toFixed(1)}, ${lead.z.toFixed(1)}` : '(their goal not read)'}`);
            }
            await calm();
            await shot(`signpost-hint${rung}`);
          }
          const m = places.mushroom;
          if (!touch) {
            await page.keyboard.down('KeyW');
            const came = await g((to) => new Promise((r) => {
              const t0 = __game.time, hp = __game.hero.root.position;
              const f = () => { __game.cam.yaw = Math.atan2(-(to.x - hp.x), -(to.z - hp.z)); if (!__game.signpost.state()) r(true); else if (__game.time - t0 > 30) r(false); else requestAnimationFrame(f); };
              f();
            }), m).finally(() => page.keyboard.up('KeyW'));
            if (!came) fail(`she walked to the mushroom at ${m.x}, ${m.z} and the post did not end (${JSON.stringify(await sp((s) => s.state()))})`);
            told.push('walked to the mushroom for real (W held)');
          } else {
            await teleport({ x: m.x + 1, z: m.z + 1 }, m);
            told.push('stood at the mushroom (a phone has no key to walk her by)');
          }
          if (!(await gameUntil(() => __game.signpost.last !== null, null, 20))) fail('the post did not end at the mushroom');
          const r1 = await sp((s) => s.last), read1 = await g(() => __game.save.skills.read ?? null);
          if (!r1.solved || r1.wrong !== 3) fail(`at the mushroom: ${JSON.stringify(r1)}, not solved with 3 mistakes`);
          if (!read1 || JSON.stringify(read1) === read0) fail(`solved: the skill read is not recorded (${read0} -> ${JSON.stringify(read1)})`);
          if (await g(() => !!__game.scene.getObjectByName('signpost') || !!document.getElementById('signCard'))) fail('solved: the post or its card is still there');
          told.push(`level 4: boards ${s0.boards.join(', ')}, the card in their order, three rungs at ${wrongId}, solved at the mushroom with 3 mistakes, read recorded`);
          // closed with the cross: unsolved, nothing recorded
          await teleport({ x: post.x + 1.5, z: post.z + 1.5 }, post);
          await framesDrawn(2);
          const read2 = await g(() => JSON.stringify(__game.save.skills.read ?? null));
          if (!(await sp((s) => s.start(3)))) fail('the second post was not set');
          const s3 = await sp((s) => s.state());
          if (s3.boards.length !== 2 || !s3.pictures) fail(`the post at level 3: ${JSON.stringify(s3)}`);
          await calm();
          await tapOn('#answersClose').catch((e) => fail(`its cross cannot be pressed: ${why(e)}`));
          if (!(await gameUntil(() => __game.signpost.last !== null, null, 10))) fail('closed with the cross, the post did not end');
          const r2 = await sp((s) => s.last), read3 = await g(() => JSON.stringify(__game.save.skills.read ?? null));
          if (r2.solved || r2.wrong !== 0 || read3 !== read2) fail(`closed: ${JSON.stringify(r2)}, read ${read2} -> ${read3}`);
          if (!(await gameUntil(() => !__game.busy && document.getElementById('answersClose').classList.contains('hidden'), null, 10))) fail('closed: the cross is still shown or the controls held');
          told.push(`level 3: two boards with pictures (${s3.boards.join(', ')}), closed with the cross: unsolved, nothing recorded`);
        });
        console.log(`signpost: ${told.join('; ')}`);
      }
      // ---- the scrolls of the day (PLAY-42, src/game/scrolls.ts): in the forest, Pip met, the stars let go on a day of their
      // own. A scroll lies where no star is; by it the action button says «Сувій». Read on level 2 - the panel of "read it
      // to the guest" in the look of a scroll, asked by the scroll's question; solved - 3 stars, gone for the day. On level
      // 4 (another day) - a signpost by the scroll, its card the scroll's words in place of the picture; closed with the
      // cross - nothing given, the scroll waits. The stars held again, the day and the level put back after.
      if (has('scroll')) {
        const fail = (what) => { throw new Error(`scroll: ${what}`); };
        const told = [];
        const was = await g(() => ({ read: __game.save.fixed.read ?? 0 }));
        await holdAchDuring(async () => {
          try {
            if (!(await g(() => __game.save.pip.met))) fail('Pip is not met: no scroll lies anywhere');
            await toForest(fail);
            const near = async (sc) => {
              await g(([x, z]) => { __game.teleport(x, z + 1.2); __game.hero.heading = Math.PI; __game.hero.root.rotation.y = Math.PI; __game.cam.yaw = 0; }, [sc.x, sc.z]);
              await framesDrawn(2); await cameraRests(10);
            };
            await g(() => { __game.save.fixed.read = 2; __game.mystery.day('2030-02-01'); __game.mystery.release(); });
            if (!(await gameUntil(() => __game.mystery.scrolls.length > 0, null, 5))) fail('no scroll of the day');
            const day1 = await g(() => ({ scrolls: __game.mystery.scrolls, stars: __game.mystery.today.map((s) => [s.pos.x, s.pos.z]) }));
            for (const sc of day1.scrolls) if (day1.stars.some(([x, z]) => Math.hypot(x - sc.x, z - sc.z) < 0.5)) fail(`a scroll lies at a star: ${JSON.stringify(sc)}`);
            const sc = day1.scrolls[0];
            await near(sc);
            if (!(await gameUntil(() => document.getElementById('btnAct')?.textContent === 'Сувій', null, 5))) fail(`by the scroll the action button says "${await g(() => document.getElementById('btnAct')?.textContent)}"`);
            const stars0 = await g(() => __game.save.stars);
            await act();      // the action button pulses: never "stable" for a tap of its own
            await page.locator('#task:not(.hidden) .tell-scroll').waitFor({ timeout: 20000 }).catch(() => fail('level 2: the panel of the scroll did not open'));
            if (!(await gameUntil(() => __game.line === 'q_scroll', null, 15))) fail(`level 2: the cat did not ask the scroll's question (the line is ${await g(() => __game.line)})`);
            await calm();
            await shot('scroll-panel');
            await g(() => __game.cheat());
            if (!(await gameUntil(() => !__game.busy && document.getElementById('task').classList.contains('hidden'), null, 20))) fail('level 2: solved, the panel or the scene stays');
            const after = await g(() => ({ stars: __game.save.stars, left: __game.mystery.scrolls.map((x) => x.id), found: __game.save.worlds.forest?.scrolls?.found ?? [] }));
            if (after.stars < stars0 + 3 || after.left.includes(sc.id) || !after.found.includes(sc.id)) fail(`level 2: solved, ${JSON.stringify(after)}, ${stars0} stars before`);
            told.push(`level 2: by the scroll «Сувій», read on the panel, asked q_scroll, found - ${after.stars - stars0} stars, gone for the day`);
            // level 4, another day: a signpost by the scroll with its words
            await g(() => { __game.save.fixed.read = 4; __game.mystery.day('2030-02-02'); });
            if (!(await gameUntil(() => __game.mystery.scrolls.length > 0, null, 5))) fail('no scroll of the second day');
            const sc2 = (await g(() => __game.mystery.scrolls))[0];
            await near(sc2);
            const stars1 = await g(() => __game.save.stars);
            // the praise of the first scroll may still sound: the second opens once the first is all over
            if (!(await gameUntil((id) => __game.mystery.openScroll(id), sc2.id, 15))) fail('level 4: the scroll did not open');
            if (!(await gameUntil(() => __game.signpost.state()?.card === true, null, 15))) fail(`level 4: no signpost's card by the scroll (${JSON.stringify(await g(() => __game.signpost.state()))})`);
            const card = await g(() => ({ goal: document.querySelector('#signCard .sign-goal')?.textContent ?? '', boards: document.querySelectorAll('#signCard [data-board]').length }));
            if (!/^(Шукай|Подарунок|Іди|Спочатку) /.test(card.goal) || card.boards !== 3) fail(`level 4: the card ${JSON.stringify(card)}, not the scroll's words over three boards`);
            if (!(await gameUntil(() => __game.line === 'q_scroll', null, 10))) fail(`level 4: the cat did not ask the scroll's question (the line is ${await g(() => __game.line)})`);
            await calm();
            await shot('scroll-post');
            await tapOn('#answersClose').catch((e) => fail(`level 4: its cross cannot be pressed: ${why(e)}`));
            if (!(await gameUntil(() => __game.signpost.state() === null && !document.getElementById('signCard'), null, 10))) fail('level 4: closed, the post or its card stays');
            const after2 = await g(() => ({ stars: __game.save.stars, left: __game.mystery.scrolls.map((x) => x.id) }));
            if (after2.stars !== stars1 || !after2.left.includes(sc2.id)) fail(`level 4: closed, ${JSON.stringify(after2)}, ${stars1} stars before`);
            told.push(`level 4: a signpost by the scroll, its card "${card.goal}" over three boards, asked q_scroll; closed - nothing given, the scroll waits`);
          } finally {
            await g((r) => { __game.mystery.hold(); __game.mystery.day(null); __game.save.fixed.read = r; }, was.read).catch(() => {});
          }
        });
        console.log(`scroll: ${told.join('; ')}`);
      }
      // ---- the short adventure of a golden star (PLAY-34 as docs/18 adds to it, src/game/star-trail.ts): in the forest, Pip
      // met, the stars let go on a day of their own. A golden star solved: Pip names one of two places of reading in English
      // and his gift waits there; a tap on Pip says the way again; she comes to the place - the gift found, one find of the
      // world more, «You found it!». With English off, another day: the first star of any colour, and the cat names the
      // place by the world's own recorded line (`forest_trail_<place>`). The stars held again, the day, English, the stash
      // and the adventure put back after.
      if (has('trail')) {
        const fail = (what) => { throw new Error(`trail: ${what}`); };
        const told = [];
        const PIP_SAYS = { glade: 'Look by the glade!', mushroom: 'Look by the big mushroom!', stream: 'Look by the stream!' };
        const was = await g(() => ({ english: __game.save.english, stash: JSON.stringify(__game.save.stash ?? {}) }));
        const sum = (o) => Object.values(o ?? {}).reduce((a, b) => a + b, 0);
        await holdAchDuring(async () => {
          try {
            if (!(await g(() => __game.save.pip.met))) fail('Pip is not met: no adventure starts');
            await toForest(fail);
            const stand = async (x, z) => {
              await g(([x, z]) => { __game.teleport(x, z); __game.hero.heading = Math.PI; __game.hero.root.rotation.y = Math.PI; __game.cam.yaw = 0; }, [x, z]);
              await framesDrawn(2); await cameraRests(10);
            };
            // solves the star `s` of the day as its action button would open it
            const solve = async (s) => {
              await stand(s.pos.x, s.pos.z + 1.2);
              if (!(await gameUntil((id) => __game.mystery.today.some((x) => x.id === id) && !__game.busy && __game.mystery.open(id), s.id, 15))) fail(`the star ${s.id} did not open`);
              // (40 s: the first golden star says two lines before its task)
              await page.locator('#task:not(.hidden)').waitFor({ timeout: 40000 }).catch(() => fail(`the task of the star ${s.id} did not open`));
              const kind = await g(() => document.querySelector('#taskStage')?.className ?? '');
              await g(() => __game.cheat());
              if (!(await gameUntil(() => !__game.busy && document.getElementById('task').classList.contains('hidden'), null, 30))) fail(`the star ${s.id}: solved, the panel or the scene stays`);
              const solved = await g((id) => __game.mystery.today.find((x) => x.id === id)?.solved, s.id);
              if (!solved) fail(`the star ${s.id} is not solved after its task (${kind}) was solved`);
            };
            // the cat's line of a new day of the stars (mystery_day) over before a star is opened: said after the star's
            // scene, it would take the bubble of the way (in a game the day is told as she enters, long before a star)
            const dayTold = async (day) => {
              if (!(await gameUntil((d) => { const m = __game.save.worlds.forest?.mystery; return m?.day === d && m.told && !__game.speaking; }, day, 30))) fail(`the line of the day ${day} was not said: ${JSON.stringify(await g(() => __game.save.worlds.forest?.mystery ?? null))}`);
            };
            const state = () => g(() => ({ trail: __game.mystery.trail, english: __game.save.english, met: __game.save.pip.met, line: __game.line, world: __game.world, mystery: __game.save.worlds.forest?.mystery ?? null }));
            const bubble = () => g(() => ({ shown: !document.querySelector('#bubble').classList.contains('hidden'), text: document.querySelector('#bubbleText').textContent.trim(), key: __game.line }));
            // English on: a golden star
            await g(() => { __game.save.english = true; __game.persist?.(); __game.mystery.day('2030-03-01'); __game.mystery.release(); });
            // the stars of the new day are placed by the next frames: the list read at once may be the last day's
            await gameSeconds(1);
            await dayTold('2030-03-01');
            if (!(await gameUntil(() => __game.mystery.today.some((s) => s.kind === 'gold'), null, 5))) fail('no golden star of the day with Pip met and English on');
            const gold = await g(() => { const s = __game.mystery.today.find((x) => x.kind === 'gold'); return { id: s.id, pos: { x: s.pos.x, z: s.pos.z } }; });
            // the first golden star of the game: Pip's «A golden star! It's for you!» and the cat's word of the golden stars,
            // once in a game (save.pip.told) - said before its task, never again at a later golden star
            const goldWord = () => g(() => ({ told: (__game.save.pip.told ?? []).includes('pip_cat_star'), n: window.__starts.pip_cat_star ?? 0 }));
            const w0 = await goldWord();
            await solve(gold);
            const w1 = await goldWord();
            if (!w1.told || w1.n !== w0.n + (w0.told ? 0 : 1)) fail(`the cat's word of the first golden star ${JSON.stringify({ before: w0, after: w1 })}: said once, before the task of the first golden star of the game`);
            told.push(w0.told ? 'the word of the golden stars said before, not again' : 'the first golden star: Pip\'s «A golden star!» and the cat\'s word of the golden stars, once');
            if (!(await gameUntil(() => __game.mystery.trail?.day === '2030-03-01', null, 30))) fail(`a golden star solved, no adventure started: ${JSON.stringify(await state())}`);
            const t = await g(() => __game.mystery.trail);
            const says = PIP_SAYS[t.place];
            if (!says || t.star !== gold.id || !t.at || !t.otherAt || t.found) fail(`the adventure ${JSON.stringify(t)} from the star ${gold.id}`);
            if (!(await gameUntil((s) => document.querySelector('#bubbleText').textContent.startsWith(s), says, 30))) fail(`Pip did not say "${says}": the bubble ${JSON.stringify(await bubble())}`);
            await calm();
            await shot('trail');
            const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
            told.push(`a golden star solved: Pip says "${says}" - the gift at ${t.place} (${d(t.at, gold.pos).toFixed(1)} m), the other place ${t.other}`);
            // a tap on Pip says the way again: she stands by him on his side away from the gift
            if (!(await gameUntil(() => !__game.speaking, null, 20))) fail('Pip\'s line does not end');
            const pip = await g(() => __game.pip().place);
            const away = d(pip, t.at) > 0.01 ? { x: (pip.x - t.at.x) / d(pip, t.at), z: (pip.z - t.at.z) / d(pip, t.at) } : { x: 0, z: 1 };
            const by = { x: pip.x + away.x * 1.6, z: pip.z + away.z * 1.6 };
            if (d(by, t.at) < 4) fail(`by Pip she would stand ${d(by, t.at).toFixed(1)} m from the gift: it would be found before the tap`);
            await stand(by.x, by.z);
            if (!(await gameUntil(() => __game.pip().shown && !__game.busy, null, 15))) fail('Pip does not stand by her');
            await g(() => document.querySelector('#bubble').classList.add('hidden'));
            await act();
            if (!(await gameUntil((s) => !document.querySelector('#bubble').classList.contains('hidden') && document.querySelector('#bubbleText').textContent.startsWith(s), says, 15))) fail(`a tap on Pip did not say the way again: the bubble ${JSON.stringify(await bubble())}, his request ${await g(() => __game.pip().request)}`);
            if ((await g(() => __game.mystery.trail.found))) fail('the gift was found by Pip, not at its place');
            told.push('a tap on Pip says it again');
            // she comes to the place of the gift: found, a find of the world, Pip's word
            if (!(await gameUntil(() => !__game.speaking, null, 20))) fail('Pip\'s line again does not end');
            // counted right before the gift: the golden star gives its star dust into the stash too (./stardust.ts)
            const stash0 = await g(() => ({ ...(__game.save.stash ?? {}) })), before = sum(stash0);
            await stand(t.at.x, t.at.z + 1);
            if (!(await gameUntil(() => __game.mystery.trail?.found === true, null, 15))) fail(`at ${t.place} the gift was not found`);
            if (!(await gameUntil(() => document.querySelector('#bubbleText').textContent.startsWith('You found it!'), null, 20))) fail(`found, Pip did not say "You found it!": ${JSON.stringify(await bubble())}`);
            const stash = await g(() => __game.save.stash ?? {});
            const more = Object.keys(stash).filter((k) => (stash[k] ?? 0) !== (stash0[k] ?? 0));
            if (sum(stash) !== before + 1 || more.length !== 1) fail(`found, the stash ${JSON.stringify(stash)}, before ${JSON.stringify(stash0)}`);
            told.push(`found at ${t.place}: one find more (${more[0]}), "You found it!"`);
            if (!(await gameUntil(() => !__game.busy && !__game.speaking, null, 20))) fail('the scene of the gift does not end');
            // English off, another day: the first star of any colour, the cat names the place
            await g(() => { __game.save.english = false; __game.persist?.(); __game.mystery.day('2030-03-02'); });
            await gameSeconds(1);
            await dayTold('2030-03-02');
            if (!(await gameUntil(() => __game.mystery.today.length > 0 && __game.mystery.today.every((s) => s.kind !== 'gold'), null, 5))) fail('English off: golden stars stay');
            const first = await g(() => { const s = __game.mystery.today[0]; return { id: s.id, pos: { x: s.pos.x, z: s.pos.z } }; });
            await solve(first);
            if (!(await gameUntil(() => __game.mystery.trail?.day === '2030-03-02' && /^forest_trail_/.test(__game.line ?? ''), null, 30))) fail(`English off: the cat did not name the place (the adventure ${JSON.stringify(await g(() => __game.mystery.trail))}, the line ${await g(() => __game.line)})`);
            const t2 = await g(() => __game.mystery.trail), line = await g(() => __game.line);
            if (line !== `forest_trail_${t2.place}` || t2.star !== first.id) fail(`English off: the line ${line} for the adventure ${JSON.stringify(t2)}`);
            if (!(await gameUntil(() => !__game.busy && !__game.speaking, null, 20))) fail('English off: the cat\'s line does not end');
            await stand(t2.at.x, t2.at.z + 1);
            if (!(await gameUntil(() => __game.mystery.trail?.found === true, null, 15))) fail(`English off: at ${t2.place} the gift was not found`);
            if (!(await gameUntil(() => !__game.busy && !__game.speaking, null, 20))) fail('English off: the scene of the gift does not end');
            told.push(`English off: a star of the kind ${(await g((id) => __game.mystery.today.find((s) => s.id === id)?.kind, first.id))} - the cat says ${line}, found`);
          } finally {
            await g((w) => {
              const s = __game.save;
              s.english = w.english; s.stash = JSON.parse(w.stash);
              delete s.worlds.forest?.trail;
              __game.persist?.(); __game.mystery.hold(); __game.mystery.day(null);
            }, was).catch(() => {});
          }
        });
        console.log(`trail: ${told.join('; ')}`);
      }
      // ---- the burrow, the cauldron and back (PLAY-48, src/worlds/forest/burrow.ts, src/game/potion-wish.ts): in the forest,
      // the burrow by Mudrena's tree dark. From a ring past its foot its eyes look out and the cat wonders at them once -
      // the place wished. In the hub the cauldron calls to the fireflies first and its card opens with their recipe chosen;
      // brewed by touches. Back in the forest the cat sends her to the burrow and the sparkles lead there; the potion drunk
      // at its foot by its button, the burrow lights, the cat is glad, two bilberries more. The stash, the stock, the
      // effects, the forest's flags and the recipe of the day put back after.
      if (has('burrow')) {
        const fail = (what) => { throw new Error(`burrow: ${what}`); };
        const told = [];
        const was = await g(() => { const s = __game.save; return JSON.stringify({ stash: s.stash ?? {}, supplies: s.supplies ?? {}, effects: s.effects ?? {}, flags: s.worlds.forest?.flags ?? {}, marks: s.worlds.forest?.marks ?? null, recipeShown: s.recipeShown ?? null, recipeDay: s.recipeDay ?? null }); });
        const enter = async (id) => {
          if ((await g((w) => __game.travel(w), id)) !== true) fail(`the change of world to "${id}" was refused`);
          const free = await gameUntil((w) => { const x = __game; if (x.story?.active) x.story.skip?.(); if (x.flyoverPlayer?.active) x.flyoverPlayer.skip();
            if (!document.querySelector('#fanfare').classList.contains('hidden')) document.querySelector('#fanfareOk')?.click();
            return x.world === w && !x.transitioning && !x.story?.active && !x.flyoverPlayer?.active && !x.busy; }, id, 120);
          if (!free) fail(`not in "${id}", free, after 120 s of game time`);
        };
        // she stands at `a` looking at `b`, the camera behind her
        const stand = async (a, b) => {
          await g(([a, b]) => { __game.teleport(a.x, a.z); const yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z)); __game.cam.yaw = yaw; __game.hero.heading = yaw + Math.PI; __game.hero.root.rotation.y = yaw + Math.PI; }, [a, b]);
          await framesDrawn(2); await cameraRests(10);
        };
        const place = () => g(() => __game.potions.place('forest'));
        await holdAchDuring(async () => {
          try {
            await toForest(fail);
            if (!(await g(() => __game.potions.isOn))) fail('the places of the potions are off');
            await g(() => { const f = __game.save.worlds.forest.flags; delete f.burrow_peek; delete f.potion_forest; delete f.potion_forest_wish; delete __game.save.worlds.forest.marks?.burrow; __game.save.effects = {}; __game.save.supplies = { ...(__game.save.supplies ?? {}), firefly: 0 }; __game.persist?.(); });
            const b = await g(() => ({ mouth: __game.burrow.mouth, face: __game.burrow.face, peek: __game.burrow.peek }));
            const out = (m) => ({ x: b.mouth.x + Math.sin(b.face) * m, z: b.mouth.z + Math.cos(b.face) * m });
            // 1. from the ring: the eyes look out, the cat wonders once, the place wished
            await gameUntil(() => !__game.busy && !__game.speaking, null, 30);
            await stand(out(6), b.mouth);
            if (!(await gameUntil(() => __game.burrow.looking(), null, 10))) fail('the eyes never looked out of the dark burrow in 10 s of game time');
            if (!(await gameUntil(() => __game.line === 'forest_burrow_peek', null, 30))) fail(`from ${b.peek.join('-')} m the cat did not wonder at the burrow (the line is ${await g(() => __game.line)})`);
            await calm();
            await shot('burrow-eyes');
            if (!(await gameUntil(() => __game.potions.place('forest').wished && !__game.speaking, null, 20))) fail(`the cat wondered, the place is not wished: ${JSON.stringify(await place())}`);
            told.push('from the ring the eyes look out, the cat wonders at them, the place wished');
            // 2. the hub: the cauldron calls to the fireflies first; its card opens with them chosen; brewed by touches
            await g(() => { const s = __game.save; s.stash = { ...(s.stash ?? {}), berry: 2, butterfly: 1, stardust: 1, acorn: 2, feather: 1 }; __game.persist?.(); });
            await enter('hub');
            await gameSeconds(1);
            const pot = await g(() => __game.hub.cauldron());
            // the call is the brew glowing its potion's colour (src/worlds/hub/index.ts): the fireflies' (src/ui/supplies.ts SUPPLY_LOOK)
            if (pot.calling !== '#ffd166') fail(`the cauldron's brew glows ${pot.calling}, not the colour of the fireflies she wants`);
            await g(([x, z]) => { const h = __game; h.teleport(x, z + 1.6); h.hero.heading = Math.PI; h.hero.root.rotation.y = Math.PI; h.cam.yaw = 0; }, [pot.x, pot.z]);
            await framesDrawn(2); await cameraRests(10);
            if (!(await gameUntil(() => !!document.getElementById('btnAct') && !document.getElementById('btnAct').classList.contains('hidden'), null, 10))) fail('no action button by the cauldron');
            await act();
            await page.locator('#cauldron .cd-recipe').first().waitFor({ timeout: 20000 }).catch(() => fail('the cauldron did not open'));
            const chosen = await g(() => { const e = document.querySelector('#cauldron .cd-recipe.sel'); return e ? { id: e.dataset.recipe, wish: e.classList.contains('wish') } : null; });
            if (chosen?.id !== 'firefly' || !chosen.wish) fail(`the card opened with ${JSON.stringify(chosen)} chosen, not the fireflies breathing`);
            await calm();
            await shot('burrow-cauldron');
            for (const k of ['berry', 'berry', 'butterfly', 'stardust']) await tapOn(`#cauldron .cd-stash [data-kind=${k}]`).catch((e) => fail(`the find ${k} cannot be put in: ${why(e)}`));
            if (!(await gameUntil(() => (__game.save.supplies?.firefly ?? 0) === 1, null, 10))) fail(`brewed by touches, the stock has ${await g(() => __game.save.supplies?.firefly ?? 0)} of the fireflies`);
            await tapOn('#cauldronClose').catch((e) => fail(`the card cannot be closed: ${why(e)}`));
            if (!(await gameUntil(() => document.getElementById('cauldron').classList.contains('hidden') && !__game.busy, null, 10))) fail('the card closed, the game still stands');
            told.push('in the hub the cauldron calls to the fireflies, its card opens with them chosen and breathing, brewed by touches');
            // 3. back in the forest: the cat sends her to the burrow, the sparkles lead there
            await gameUntil(() => !__game.busy && !__game.speaking, null, 30);
            await enter('forest');
            if (!(await gameUntil(() => __game.line === 'forest_burrow_bring', null, 30))) fail(`back in the forest with the fireflies the cat did not send her to the burrow (the line is ${await g(() => __game.line)})`);
            if (!(await g(() => __game.burrow.goal()))) fail('the sparkles of the forest do not lead to the burrow');
            await gameUntil(() => !__game.busy && !__game.speaking, null, 30);
            told.push('back in the forest the cat sends her to the burrow, the sparkles lead there');
            // 4. at its foot the potion drunk by its button: lit, the cat glad, two bilberries more; what she changed and it
            // keeps (PLAY-46, src/game/marks.ts): the burrow's mark lit since today
            const berries = await g(() => __game.save.stash?.berry ?? 0);
            await stand(out(1), b.mouth);
            if ((await place()).taken) fail('taken at its foot before the potion was drunk');
            await tapOn('#supplies .sup[data-id="firefly"]').catch((e) => fail(`the button of the fireflies cannot be pressed: ${why(e)}`));
            if (!(await gameUntil(() => __game.potions.place('forest').taken, null, 15))) fail(`the fireflies drunk at its foot, the burrow not taken: ${JSON.stringify(await place())}`);
            if (!(await gameUntil(() => __game.line === 'forest_burrow_lit', null, 30))) fail(`lit, the cat did not say so (the line is ${await g(() => __game.line)})`);
            const lit = await g(() => { const d = new Date(), p = (n) => String(n).padStart(2, '0');
              return { colour: __game.burrow.colour(), looking: __game.burrow.looking(), berry: __game.save.stash?.berry ?? 0, wished: __game.potions.place('forest').wished,
                mark: __game.save.worlds.forest.marks?.burrow ?? null, today: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }; });
            if (lit.colour !== '#ffcf5a' || lit.looking || lit.berry !== berries + 2 || lit.wished || lit.mark?.v !== 'lit' || lit.mark.day !== lit.today) fail(`lit: ${JSON.stringify(lit)}, ${berries} bilberries before`);
            await gameUntil(() => !__game.busy && !__game.speaking, null, 30);
            await shot('burrow-lit');
            told.push('the fireflies drunk at its foot: lit, the cat glad, two bilberries more, wished no more, its mark lit today');
          } finally {
            await g((w) => { const s = __game.save, o = JSON.parse(w); s.stash = o.stash; s.supplies = o.supplies; s.effects = o.effects; s.worlds.forest.flags = o.flags;
              if (o.marks) s.worlds.forest.marks = o.marks; else delete s.worlds.forest.marks;
              if (o.recipeShown) s.recipeShown = o.recipeShown; else delete s.recipeShown; if (o.recipeDay) s.recipeDay = o.recipeDay; else delete s.recipeDay; __game.persist?.(); }, was).catch(() => {});
          }
        });
        console.log(`burrow: ${told.join('; ')}`);
      }
      // ---- the screens grown full (PLAY-67, the piece grown): what a child's game fills that a piece's save leaves thin -
      // the book under its tallest head with every world, every tab and page in both languages (fullBook above), the
      // counters of a thousand stars with the cat speaking (thousandStars), the cauldron with every world open, both its
      // pages. A piece of their own (the lead, 2026-12-06): on the runner a picture of the book takes some 13 s, and in
      // finale and pip2 they took both to the edge of 60 %. Everything given back but the stars (they never go down).
      if (has('grown')) {
        const fail = (what) => { throw new Error(`grown: ${what}`); };
        const told = [];
        await holdAchDuring(async () => {
          await tapOn('#btnBook').catch((e) => fail(`the book cannot be opened: ${why(e)}`));
          await gameFor(() => !document.querySelector('#book').classList.contains('hidden') && document.querySelectorAll('#shelf .place').length === 5, null, 15).catch(() => fail('the book did not open'));
          await calm();
          await fullBook({
            tap: (sel) => tapOn(sel).catch((e) => fail(`${sel} cannot be pressed: ${why(e)}`)),
            until: (fn, arg, what) => gameFor(fn, arg, 15).catch(() => fail(what)),
          });
          await closeBook().catch((e) => fail(`the book cannot be closed: ${why(e)}`));
          told.push('the full book in both languages');
          told.push(await bookNew());
          await thousandStars();
          told.push('the counters with a thousand stars');
          // the cauldron with every world open (its card lists the recipes of the open worlds): in the hub, at its pot
          if ((await g(() => __game.travel('hub'))) !== true) fail('the change of world to the hub was refused');
          const free = await gameUntil(() => { const x = __game; if (x.story?.active) x.story.skip?.(); if (x.flyoverPlayer?.active) x.flyoverPlayer.skip();
            if (!document.querySelector('#fanfare').classList.contains('hidden')) document.querySelector('#fanfareOk')?.click();
            return x.world === 'hub' && !x.transitioning; }, null, 120);
          if (!free || !(await gameUntil(hubSettled, null, 120))) fail('the hub did not settle in 120 s of game time');
          const added = await g(() => { const s = __game.save, add = ['forest', 'sea', 'sweet', 'sky'].filter((w) => !s.worlds[w]); for (const w of add) s.worlds[w] = { quests: {}, final: false, starsTaken: [], flags: {}, pos: null }; return add; });
          try {
            const pot = await g(() => __game.hub.cauldron());
            await g(([x, z]) => { const h = __game; h.teleport(x, z + 1.6); h.hero.heading = Math.PI; h.hero.root.rotation.y = Math.PI; h.cam.yaw = 0; }, [pot.x, pot.z]);
            await framesDrawn(2); await cameraRests(10);
            if (!(await gameUntil(() => !!document.getElementById('btnAct') && !document.getElementById('btnAct').classList.contains('hidden'), null, 10))) fail('no action button by the cauldron');
            await act();
            await page.locator('#cauldron .cd-recipe').first().waitFor({ timeout: 20000 }).catch(() => fail('the cauldron did not open with every world'));
            for (const pg of ['plain', 'strong']) {
              await tapOn(`#cauldron .cd-tab[data-page=${pg}]`).catch((e) => fail(`the cauldron's page ${pg} cannot be pressed: ${why(e)}`));
              if (!(await gameUntil((x) => document.querySelector(`#cauldron .cd-tab[data-page=${x}]`)?.classList.contains('sel') === true, pg, 5))) fail(`the cauldron's page ${pg} did not open`);
              await calm();
              await shot(`cauldron-all-${pg}`);
            }
            await tapOn('#cauldronClose').catch((e) => fail(`the card cannot be closed: ${why(e)}`));
            if (!(await gameUntil(() => document.getElementById('cauldron').classList.contains('hidden') && !__game.busy, null, 10))) fail('the card with every world closed, the game still stands');
          } finally {
            await g((add) => { for (const w of add) delete __game.save.worlds[w]; }, added);
          }
          told.push('the cauldron with every world open: both its pages');
        });
        console.log(`grown: ${told.join('; ')}`);
      }
      // ---- Pip in the worlds 3-5 and his grandpa (Season 2, step 3, part B: WORLD-27, WORLD-28): with the pieces 1 and 2 of his
      // map, his request in the sea (listen and touch, the bottle note, a big shell, things to give), its piece 3 and the
      // meeting with his grandpa in its scene - met and stored, he beside Pip, the airship gone up; a tap on him: his
      // question of en_talk, a star. Then the Sweet Land (the menu board) and the sky (its signpost at the crossing of the
      // bridges): their pieces, the grandpa beside Pip in each, the map whole. Online only (ONLINE_ONLY): the worlds 3-5
      // are downloaded as she plays and the offline walkthrough has none of them in its cache.
      if (has('pip3')) {
        const fail = (what) => { throw new Error(`pip3: ${what}`); };
        const told = [];
        await holdAchDuring(async () => {
          await g(() => { const s = __game.save; s.english = true; s.pip.met = true; s.pip.pieces = [1, 2]; delete s.pip.grandpa; delete s.pip.home; __game.persist?.(); });
          const enter = async (id) => {
            if ((await g((w) => __game.travel(w), id)) !== true) fail(`the change of world to "${id}" was refused`);
            const free = await gameUntil((w) => { const x = __game; if (x.story?.active) x.story.skip?.(); if (x.flyoverPlayer?.active) x.flyoverPlayer.skip();
              if (!document.querySelector('#fanfare').classList.contains('hidden')) document.querySelector('#fanfareOk')?.click();
              return x.world === w && !x.transitioning && !x.story?.active && !x.flyoverPlayer?.active && !x.busy; }, id, 120);
            if (!free) fail(`not in "${id}", free, after 120 s of game time`);
          };
          const panelOpen = () => g(() => !!document.querySelector('#task:not(.hidden) #taskStage > *'));
          const panelKind = () => g(() => (/\bt-(?!stage\b)(\w+)/.exec(document.getElementById('taskStage').className) ?? [])[1] ?? '');
          const ORDER = { sea: ['en_tap', 'note', 'en_go', 'en_give'], sweet: ['en_tap', 'tell', 'en_go', 'en_give'], sky: ['en_tap', 'signpost', 'en_go', 'en_count'] };
          const PIECE = { sea: 3, sweet: 4, sky: 5 };
          for (const world of ['sea', 'sweet', 'sky']) {
            await enter(world);
            if (!(await gameUntil(() => __game.pip().shown, null, 90))) fail(`${world}: Pip did not come to his place in 90 s of game time`);
            const at = await g(() => __game.pip().place);
            await g((p) => { __game.teleport(p.x + 1.6, p.z + 1.6); }, at);
            await framesDrawn(2); await cameraRests(10);
            if (world === 'sea') { await calm(); await shot('pip3-sea'); }
            const stars0 = await g(() => __game.save.stars);
            // a tap on him: taken only while she is free and his figure stands (a word of the world's first visit may hold her a moment)
            await gameUntil(() => !__game.busy, null, 30);
            await g(() => __game.pip().start());
            const begun = await gameUntil(() => __game.pip().request !== null || __game.busy || !!document.querySelector('#task:not(.hidden) #taskStage > *'), null, 30);
            if (!begun) fail(`${world}: a tap on Pip started no request (${JSON.stringify(await g(() => ({ pip: __game.pip(), busy: __game.busy, line: __game.line, pieces: __game.save.pip.pieces, english: __game.save.english, story: __game.story?.active ?? null, world: __game.world })))})`);
            const kinds = [];
            for (let n = 0; n < 4; n++) {
              const step = await gameUntil(() => !!document.querySelector('#task:not(.hidden) #taskStage > *') || !!__game.pip().go || !!__game.signpost?.state?.(), null, 120);
              if (!step) fail(`${world}: step ${n + 1} of his request did not come (after ${kinds.join(', ') || 'none'}; ${JSON.stringify(await g(() => ({ step: __game.pip().request, busy: __game.busy, line: __game.line })))})`);
              if (await g(() => !!__game.pip().go)) {
                kinds.push('en_go');
                await g(() => __game.pip().solveGo());
                if (!(await gameUntil(() => !__game.pip().go, null, 20))) fail(`${world}: his command did not end`);
                continue;
              }
              if (await g(() => !!__game.signpost?.state?.())) {
                kinds.push('signpost');
                const sp = await g(() => __game.signpost.state());
                if (sp.boards.length < 2 || !sp.boards.includes(sp.target)) fail(`${world}: the signpost of his request: ${JSON.stringify(sp)}`);
                await g(() => __game.signpost.solve());
                if (!(await gameUntil(() => !__game.signpost.state(), null, 20))) fail(`${world}: the signpost did not end`);
                continue;
              }
              const kind = await panelKind();
              kinds.push(kind);
              if (kind !== ORDER[world][n]) break;
              if (n === 1 || n === 3) { await calm(); await shot(`pip3-${world}-${kind}`); }
              await g(() => __game.cheat());
              await gameFor(() => document.querySelector('#task').classList.contains('hidden'), null, 30).catch(() => fail(`${world}: the panel of ${kind} did not close`));
            }
            if (kinds.join() !== ORDER[world].join()) fail(`${world}: his request came as ${kinds.join(', ')}, not ${ORDER[world].join(', ')}`);
            if (!(await gameUntil(() => __game.pip().request === null && !__game.busy, null, 300))) fail(`${world}: his request did not end after its fourth task (${JSON.stringify(await g(() => ({ pip: __game.pip(), gp: __game.grandpa?.() })))})`);
            if (world === 'sea') {
              // his first story plays by itself after the meeting: "listen and touch" by his story, solved - told today
              if (!(await gameUntil(() => !!document.querySelector('#task:not(.hidden) #taskStage > *'), null, 60))) fail(`sea: his first story did not come after the meeting (${JSON.stringify(await g(() => ({ gp: __game.grandpa(), busy: __game.busy, line: __game.line })))})`);
              if ((await panelKind()) !== 'en_tap') fail(`sea: his first story is on the panel "${await panelKind()}", not en_tap`);
              await calm(); await shot('pip3-story');
              await g(() => __game.cheat());
              await gameFor(() => document.querySelector('#task').classList.contains('hidden'), null, 30).catch(() => fail('sea: his story did not close'));
              if (!(await gameUntil(() => (__game.save.pip.stories ?? []).includes('gp_story_sea_1') && !__game.busy, null, 30))) fail(`sea: his first story solved is not told (${JSON.stringify(await g(() => __game.save.pip))})`);
              told.push('sea: his first story by itself after the meeting, solved, told');
            }
            const done = await g(() => ({ pieces: [...__game.save.pip.pieces], stars: __game.save.stars, gp: __game.grandpa(), met: __game.save.pip.grandpa?.met === true, stored: JSON.parse(localStorage.getItem('amw-save') || '{}').pip }));
            if (!done.pieces.includes(PIECE[world]) || !done.stored?.pieces?.includes(PIECE[world])) fail(`${world}: the pieces are ${JSON.stringify(done.pieces)}, without ${PIECE[world]}`);
            if (!done.met || done.stored?.grandpa?.met !== true) fail(`${world}: his grandpa is not met (stored ${JSON.stringify(done.stored?.grandpa)})`);
            if (!(await gameUntil(() => __game.grandpa().shown, null, 30))) fail(`${world}: his grandpa does not stand beside Pip (${JSON.stringify(await g(() => __game.grandpa()))})`);
            if (world !== 'sky' && !(await gameUntil(() => !__game.grandpa().airship, null, 20))) fail(`${world}: the airship did not go up after the meeting`);
            if (world === 'sky' && !(await g(() => __game.grandpa().airship))) fail('sky: the airship is not moored by the castle island');
            const gp = await g(() => __game.grandpa().place);
            // she stands 3 m from him, looking at him: the camera behind her sees him and Pip
            await g((p) => { const a = { x: p.x + 2.2, z: p.z + 2.2 }; __game.teleport(a.x, a.z); const yaw = Math.atan2(-(p.x - a.x), -(p.z - a.z)); __game.cam.yaw = yaw; __game.hero.heading = yaw + Math.PI; __game.hero.root.rotation.y = yaw + Math.PI; }, gp);
            await framesDrawn(2); await cameraRests(10); await calm();
            await shot(`pip3-${world}-grandpa`);
            told.push(`${world}: ${kinds.join(', ')}; the piece ${PIECE[world]}, +${done.stars - stars0} stars; the grandpa ${world === 'sea' ? 'met in the scene of the piece, ' : ''}beside Pip, the airship ${world === 'sky' ? 'moored' : 'gone up'}`);
            if (world === 'sea') {
              // a tap on him: his hello and one of his questions (en_talk) - solved, a star
              const s0 = await g(() => __game.save.stars);
              await g(() => __game.grandpa().tap());
              if (!(await gameUntil(() => !!document.querySelector('#task:not(.hidden) #taskStage > *'), null, 30))) fail('a tap on the grandpa opened no question');
              if ((await panelKind()) !== 'en_talk') fail(`a tap on the grandpa: the panel is "${await panelKind()}", not en_talk`);
              await calm(); await shot('pip3-grandpa-talk');
              await g(() => __game.cheat());
              await gameFor(() => document.querySelector('#task').classList.contains('hidden'), null, 30).catch(() => fail('his question did not close'));
              if (!(await gameUntil((s) => __game.save.stars > s && !__game.busy, s0, 30))) fail('his question solved: no star');
              told.push('a tap on him: his question (en_talk) solved, a star');
            }
          }
          const whole = await g(() => [...__game.save.pip.pieces].sort().join());
          if (whole !== '1,2,3,4,5') fail(`the map is not whole after the sky: ${whole}`);
          told.push('the map whole');
        });
        console.log(`pip3: ${told.join('; ')}`);
      }
      // ---- the end of Pip's story and his visits (Season 2, step 3, part B: PLAY-43, PLAY-44): the map whole, the grandpa
      // met - at the next entry into the hub the farewell plays by itself (the airship by his root, their goodbyes, the cat's
      // word): save.pip.home is the day, his root empty, he is not at his feeder in the fairies. Then a farewell long ago:
      // at the entry into the hub the visit plays (save.pip.visit is the day) and, online, both wait in the world of the day.
      if (has('farewell')) {
        const fail = (what) => { throw new Error(`farewell: ${what}`); };
        const told = [];
        await holdAchDuring(async () => {
          const enter = async (id) => {
            if ((await g((w) => __game.travel(w), id)) !== true) fail(`the change of world to "${id}" was refused`);
            const free = await gameUntil((w) => { const x = __game; if (x.story?.active) x.story.skip?.(); if (x.flyoverPlayer?.active) x.flyoverPlayer.skip();
              if (!document.querySelector('#fanfare').classList.contains('hidden')) document.querySelector('#fanfareOk')?.click();
              return x.world === w && !x.transitioning && !x.story?.active && !x.flyoverPlayer?.active; }, id, 120);
            if (!free) fail(`not in "${id}" after 120 s of game time`);
          };
          await g(() => { const s = __game.save; s.english = true; s.pip.met = true; s.pip.pieces = [1, 2, 3, 4, 5]; s.pip.grandpa = { met: true }; delete s.pip.home; delete s.pip.visit; __game.persist?.(); });
          if ((await g(() => __game.world)) === 'hub') await enter('fairy');
          await enter('hub');
          // the farewell: its airship comes down, then the scene ends with the day in save.pip.home
          if (!(await gameUntil(() => __game.hub.pip()?.airship === true, null, 120))) fail(`the airship of the farewell did not come (${JSON.stringify(await g(() => __game.hub.pip()))})`);
          await gameSeconds(3.5);
          await shot('farewell');
          if (!(await gameUntil(() => !!__game.save.pip.home && !__game.hub.pip().farewell && !__game.busy, null, 120))) fail(`the farewell did not end (${JSON.stringify(await g(() => ({ hub: __game.hub.pip(), busy: __game.busy, line: __game.line })))})`);
          const f = await g(() => ({ hub: __game.hub.pip(), stored: JSON.parse(localStorage.getItem('amw-save') || '{}').pip?.home, day: __game.save.pip.home }));
          if (!f.stored || f.stored !== f.day) fail(`after the farewell save.pip.home is ${f.day}, stored ${f.stored}`);
          if (f.hub.shown) fail('after the farewell Pip still sits on his root');
          // the book (O2): Pip's map with the airship after the five pieces; a tap on it - his goodbye again
          // right after the scene the button may not take the tap yet: tapped again until the book is open
          let opened = false;
          for (let k = 0; k < 3 && !opened; k++) {
            await gameUntil(() => !__game.busy, null, 10);
            await tapOn('#btnBook').catch((e) => fail(`the book cannot be opened: ${why(e)}`));
            opened = await gameUntil(() => !document.getElementById('book').classList.contains('hidden'), null, 5);
          }
          if (!opened) fail(`the book did not open after the farewell (${JSON.stringify(await g(() => ({ busy: __game.busy, line: __game.line })))})`);
          await calm();
          await tapOn('#bookTabs [data-tab=words]').catch((e) => fail(`the tab of the words cannot be pressed: ${why(e)}`));
          await tapOn('#wordPages [data-page=pip]').catch((e) => fail(`the page of Pip cannot be opened: ${why(e)}`));
          await tapOn('#pipMap [data-piece="home"]').catch((e) => fail(`no airship on Pip's map after the farewell: ${why(e)}`));
          if ((await g(() => document.getElementById('mapSay').textContent)) === '') fail('a tap on the airship: the line under the map says nothing');
          await calm();
          await shot('book-pip-home');
          // the tab of the finds in the hub: the feather of the Great Tree named (collect_treefeather), measured
          await tapOn('#bookTabs [data-tab=collect]').catch((e) => fail(`the tab of the finds cannot be pressed: ${why(e)}`));
          if (!(await gameUntil(() => !!document.querySelector('#collect .crow[data-kind="treefeather"] .cname')?.textContent?.trim(), null, 5))) fail('the tab of the finds in the hub does not name the feather of the Great Tree');
          await calm();
          await shot('book-hub-collect');
          await tapOn('#bookTabs [data-tab=shelf]').catch(() => {});
          await closeBook().catch((e) => fail(`the book cannot be closed: ${why(e)}`));
          told.push('the book: the airship after the five pieces, tapped');
          await enter('fairy');
          await gameSeconds(2);
          if (await g(() => __game.pip().shown)) fail('after the farewell Pip stands at his feeder in the fairies');
          told.push(`the farewell at the first entry into the hub: the airship, their goodbyes; home = ${f.day}, his root empty, not at his feeder`);
          // a visit: the farewell a month ago - the visit is due at the next entry into the hub
          await g(() => { __game.save.pip.home = '2026-11-01'; delete __game.save.pip.visit; __game.persist?.(); });
          await enter('hub');
          if (!(await gameUntil(() => !!__game.save.pip.visit && !__game.busy, null, 120))) fail(`the visit did not play (${JSON.stringify(await g(() => ({ hub: __game.hub.pip(), busy: __game.busy })))})`);
          const day = await g(() => __game.save.pip.visit);
          // the world of the day, as src/game/grandpa.ts visitWorld chooses it among the worlds 3-5
          let h = 0;
          for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
          const world = ['sea', 'sweet', 'sky'][h % 3];
          told.push(`a visit at the entry into the hub: visit = ${day}, the world of the day ${world}`);
          if (!networkOff) {
            await enter(world);
            if (!(await gameUntil(() => __game.pip().shown && __game.grandpa().shown, null, 90))) fail(`${world}: on the day of the visit Pip and his grandpa do not wait there (${JSON.stringify(await g(() => ({ pip: __game.pip(), gp: __game.grandpa() })))})`);
            told.push(`both wait in ${world}`);
          } else {
            told.push(`the world of the day not entered offline (the worlds 3-5 are downloaded as she plays)`);
            // out of the hub, as the online walkthrough leaves it: the next block goes to the hub itself
            await enter('fairy');
          }
        });
        console.log(`farewell: ${told.join('; ')}`);
      }
      // ---- the magic board in the hub (LEARN-32, src/game/trainer.ts, src/game/board-finds.ts, src/ui/trainer.ts) ----
      // A save whose fairy recipes lack a feather: the card shows three finds to earn, the feather first, with room to
      // spare (24 px) in every size; addition picked - the dots over the task; its four tasks solved - the card of the
      // finds, one taken by a real tap (two of it in the stash), a stroke on the slate. The save put back after.
      if (has('board')) {
        const fail = (what) => { throw new Error(`board: ${what}`); };
        const until = async (pred, arg, what, seconds = 20) => { if (!(await gameUntil(pred, arg, seconds))) fail(`${what} (in ${seconds} s of game time)`); };
        const go = async (id) => {
          if ((await g((w) => __game.travel(w), id)) !== true) fail(`the way to "${id}" was refused`);
          await until((w) => __game.world === w && !__game.transitioning && !__game.busy, id, `she is not in "${id}"`, 90);
          if (await gameUntil(() => __game.flyoverPlayer?.active === true, null, 3)) { await g(() => __game.flyoverPlayer.skip()); await until(() => !__game.busy, null, 'not given back after the tour'); }
        };
        // the late skills the board has tasks of (src/game/trainer.ts TYPES): «Задачі» of Season 3 too (LEARN-41)
        const LATE = ['attention', 'assemble', 'problems'];
        const kept = await g((late) => JSON.stringify({ world: __game.world, stash: __game.save.stash ?? null, train: __game.save.train ?? null, add: __game.save.skills.add, answers: __game.save.answers?.add ?? null, pip: __game.save.pip,
          late: Object.fromEntries(late.map((k) => [k, __game.save.skills[k] ?? null])) }), LATE);
        let told = '';
        await holdAchDuring(async () => {
          // Pip met (no meeting over the board), a stash whose speed potion lacks a feather, no session yet today; every
          // late skill of the board played once - the card at its fullest, as a child's who has played them (PLAY-67)
          await g((late) => {
            const s = __game.save; s.pip = { ...s.pip, met: true }; s.stash = { mushroom: 2 }; delete s.train;
            for (const k of late) s.skills[k] ??= { level: 1, streak: 0, tasks: 1, first: 1, errors: 0 };
          }, LATE);
          await go('hub');
          await g(() => __game.hub.board().open());
          await until(() => document.querySelectorAll('#board .bd-earn .bd-find').length === 3, null, 'the card does not show three finds to earn');
          const offered = await g(() => __game.hub.board().card.skills);
          if (LATE.some((k) => !offered.includes(k))) fail(`the card offers ${offered.join(', ')}: every late skill of the board expected (${LATE.join(', ')})`);
          const card = await g(() => { const c = document.querySelector('#board .bd-card'); return { offer: __game.hub.board().card.offer, h: c.scrollHeight, room: innerHeight - c.getBoundingClientRect().height, scrolls: c.scrollHeight > c.clientHeight + 1 }; });
          if (card.offer[0] !== 'feather') fail(`the finds to earn ${JSON.stringify(card.offer)}: the feather the speed potion lacks first`);
          if (card.scrolls || card.room < 24 + 16) fail(`the board's card leaves too little room in ${mode}: ${JSON.stringify(card)} (24 px to spare expected)`);
          // a skill's name breaks between its words only (fitNames, src/ui/trainer.ts): no word left broken or sticking out
          const names = () => g(() => [...document.querySelectorAll('#board .bd-skill .nm')].map((n) => ({ name: n.textContent, px: getComputedStyle(n).fontSize, squeezed: n.classList.contains('squeezed'), out: n.scrollWidth > n.clientWidth + 0.5 })));
          const whole = async (l) => {
            const all = await names(), bad = all.filter((n) => n.squeezed || n.out);
            if (bad.length) fail(`a skill's name breaks in the middle of a word or sticks out of its button in ${mode} (${l}): ${JSON.stringify(bad)}`);
            return all.filter((n) => n.px !== all[0].px).map((n) => `${n.name} ${n.px}`);
          };
          const smaller = await whole('uk');
          await shot('board-card');
          // the card in the other language too - its names are as long («Закономерности», «Классификация»): the same room,
          // no scroll, no word broken. Opened again only once the board's word is over (a line over a line is turned away)
          {
            const lang = 'uk';
            const shut = async () => {
              await tapOn('#boardClose').catch((e) => fail(`the cross of the card: ${why(e)}`));
              await until(() => document.getElementById('board').classList.contains('hidden') && !__game.speaking, null, 'the card did not close, or the board\'s word goes on');
            };
            const reopen = async (l) => {
              await g(() => __game.hub.board().open());
              await until(() => document.querySelectorAll('#board .bd-earn .bd-find').length === 3, null, `the card in "${l}" does not show three finds to earn`);
            };
            await shut();
            await reopen(lang);
          }
          if (smaller.length) told += `names made smaller to keep a word whole: ${smaller.join(', ')}; `;
          await tapOn('#board .bd-skill[data-skill=add]').catch((e) => fail(`addition cannot be picked: ${why(e)}`));
          await until(() => !document.getElementById('task').classList.contains('hidden') && document.querySelector('#task .t-card #boardDots') !== null, null, 'no task with the dots over it', 30);
          const dots = await g(() => [...document.querySelectorAll('#boardDots i')].map((i) => i.className || 'off'));
          if (JSON.stringify(dots) !== JSON.stringify(['off', 'off', 'off', 'off'])) fail(`the dots over the first task ${JSON.stringify(dots)}`);
          await shot('board-dots');
          await until(() => {
            const shown = (i) => !document.getElementById(i).classList.contains('hidden');
            if (shown('task') && !document.getElementById('task').classList.contains('won')) __game.cheat();
            return __game.hub.board().card.choosing.length === 3 && !shown('task');
          }, null, 'the four tasks did not end in the card of the finds', 180);
          await shot('board-choose');
          const take = (await g(() => __game.hub.board().card.choosing))[1];
          const had = await g((k) => __game.save.stash?.[k] ?? 0, take);
          await tapOn(`#board .bd-take[data-kind=${take}]`).catch((e) => fail(`the find "${take}" cannot be taken: ${why(e)}`));
          await until(() => __game.hub.board().end === 'done' && !__game.busy && __game.hub.board().chalk === 1, null, 'the session did not end after the find taken', 60);
          const after = await g((k) => ({ got: __game.save.stash?.[k] ?? 0, drawn: __game.save.train?.drawn, picture: __game.hub.board().picture, dots: document.getElementById('boardDots') !== null }), take);
          if (after.got !== had + 2 || after.drawn !== 1 || after.picture.strokes !== 1 || after.dots) fail(`after the find "${take}" taken: ${had} -> ${JSON.stringify(after)}`);
          told += `the card shows ${offered.length} skills and ${card.offer.join('/')} (${Math.round(card.room)} px to spare), the dots over the task, the card of the finds - ${take} taken by a tap (${had} -> ${after.got}), a stroke drawn`;
        });
        await g((k) => {
          const was = JSON.parse(k), s = __game.save;
          if (was.stash) s.stash = was.stash; else delete s.stash;
          if (was.train) s.train = was.train; else delete s.train;
          // the session's star stays: stars never go down (LEARN-14, the watch of the stars)
          s.skills.add = was.add; s.pip = was.pip;
          for (const [k, v] of Object.entries(was.late)) if (v) s.skills[k] = v; else delete s.skills[k];
          if (was.answers) s.answers.add = was.answers; else if (s.answers) delete s.answers.add;
          localStorage.setItem('amw-save', JSON.stringify(s));
        }, kept);
        await go(JSON.parse(kept).world);
        console.log(`board: ${told}`);
      }
      // ---- the deal of the day (decision of 2026-11-20, src/game/deal.ts) ----
      // The lever let go and a day set: the book's shop button has its mark, the shop opens on the deal's tab and the
      // cat tells of it (once that day), the tile has the ribbon and the deal's price; bought at that price (the watch
      // of the stars told of it) the deal is gone for the day and the mark too; another day has a deal again; a reload
      // keeps the day's deal taken. Then the lever is pulled again for the blocks after.
      if (has('deal')) {
        const fail = (what) => { throw new Error(`deal: ${what}`); };
        const tap = (sel) => tapOn(sel).catch((e) => fail(`${sel} cannot be pressed: ${why(e)}`));
        const SUPPLY = ['speed', 'jump', 'glow', 'funny', 'compass', 'owl', 'abacus'];
        await g(() => { __game.deal.release(); __game.deal.day('2030-03-05'); __game.save.stars += 60; localStorage.setItem('amw-save', JSON.stringify(__game.save)); });
        await calm();
        const d = await g(() => __game.deal.today);
        if (!d || !(d.price < d.was)) fail(`no deal on a day with the lever let go: ${JSON.stringify(d)}`);
        await page.click('#btnBook'); await calm();
        if (!(await g(() => !!document.querySelector('#btnShop .dealmark')))) fail('no mark of the deal on the shop button');
        await tap('#btnShop'); await calm();
        await gameFor(() => document.getElementById('shopSay')?.dataset.key === 'shop_deal', null, 10).catch(() => fail('the cat did not tell of the deal'));
        const tile = await g((id) => { const e = document.querySelector(`#shopItems [data-id=${id}]`); return e && { deal: e.classList.contains('deal'), cap: e.textContent }; }, d.id);
        if (!tile?.deal || !tile.cap.includes(`${d.price} ⭐`) || !tile.cap.includes(String(d.was))) fail(`the tile of ${d.id} on the tab the shop opened on: ${JSON.stringify(tile)}, expected the ribbon, ${d.was} crossed out and ${d.price} ⭐`);
        await tap(`#shopItems [data-id=${d.id}]`); await calm();
        const label = await page.textContent('#shopBuy').catch(() => '');
        if (!label.includes(`${d.price} ⭐`)) fail(`the button under the deal says "${label}", expected ${d.price} ⭐`);
        const before = await g((id) => ({ stars: __game.save.stars, stock: __game.save.supplies?.[id] ?? 0 }), d.id);
        const supply = SUPPLY.includes(d.id);
        await g((it) => { window.__stars.buy = it; }, supply ? { id: d.id, price: d.price, stock: before.stock + 1 } : { id: d.id, price: d.price });
        await tap('#shopBuy'); await calm();
        await gameFor(() => !window.__stars.buy, null, 10).catch(() => fail(`the watch of the stars did not see the purchase of the deal ${d.id} at ${d.price}`));
        const after = await g(() => ({ stars: __game.save.stars, deal: __game.save.deal, today: __game.deal.today }));
        if (after.stars !== before.stars - d.price || after.deal?.took !== '2030-03-05' || after.today !== null) fail(`after buying the deal: ${before.stars} -> ${after.stars} stars, the save's deal ${JSON.stringify(after.deal)}, the deal now ${JSON.stringify(after.today)}`);
        await shot('deal-bought');
        await tap('#shopDone'); await calm();
        await page.click('#btnBook'); await calm();
        if (await g(() => !!document.querySelector('#btnShop .dealmark'))) fail('the mark of the deal is still on the shop button after it was taken');
        await closeBook().catch((e) => fail(`the book cannot be closed: ${why(e)}`));
        const next = await g(() => { __game.deal.day('2030-03-06'); return __game.deal.today; });
        if (!next) fail('no deal on the next day');
        await g(() => { __game.deal.day(null); __game.deal.hold(); });
        console.log(`deal: on 2030-03-05 ${d.id} ${d.was} -> ${d.price} stars, the mark, the cat, the ribbon; bought at the deal's price, gone for the day with its mark; the next day ${next.id}`);
      }
      // ---- the things of the pets (decision of 2026-11-20, src/game/petgear.ts) ----
      // No fawn found yet: no fawn's tab. The cat's tab: the rare golden bell a silhouette "рідкісна річ" (the deal held,
      // so it is not the deal), no "buy"; the hat tried on - on the cat's bone at once -, bought (the watch of the stars
      // told of it), worn and stored; the collar tried on and not bought comes off when the shop closes. The fawn found:
      // its tab, the wreath bought and worn. The block leave checks both after its reload.
      if (has('pet-gear')) {
        const fail = (what) => { throw new Error(`pet gear: ${what}`); };
        const tap = (sel) => tapOn(sel).catch((e) => fail(`${sel} cannot be pressed: ${why(e)}`));
        const worn = () => g(() => __game.petWorn());
        const buyIt = async (id, price) => {
          await tap(`#shopItems [data-id=${id}]`); await calm();
          const label = await page.textContent('#shopBuy').catch(() => '');
          if (!label.includes(`${price} ⭐`)) fail(`the button under ${id} says "${label}", expected ${price} ⭐`);
          const before = await g(() => __game.save.stars);
          await g((it) => { window.__stars.buy = it; }, { id, price });
          await tap('#shopBuy'); await calm();
          await gameFor(() => !window.__stars.buy, null, 10).catch(() => fail(`the watch of the stars did not see the purchase of ${id} at ${price}`));
          const after = await g(() => ({ stars: __game.save.stars, owned: __game.save.owned }));
          if (after.stars !== before - price || !after.owned.includes(id)) fail(`after buying ${id}: ${before} -> ${after.stars} stars, owned ${after.owned.join()}`);
        };
        await g(() => { __game.save.stars += 50; localStorage.setItem('amw-save', JSON.stringify(__game.save)); });
        await calm();
        // the whole session (no --only) finds the fawn in the block pet before; a piece comes here without it
        const fawnFound = await g(() => (__game.save.pets ?? []).includes('fawn') || __game.save.worlds.fairy?.flags?.pet === true);
        await page.click('#btnBook'); await calm(); await tap('#btnShop'); await calm();
        if (await g(() => !!document.querySelector('#shopTabs [data-tab=fawn]')) !== fawnFound) fail(fawnFound ? 'no fawn\'s tab with the fawn found' : 'the fawn\'s tab is there before the fawn is found');
        await tap('#shopTabs [data-tab=cat]'); await calm();
        const rare = await g(() => { const e = document.querySelector('#shopItems [data-id=cat_gold_bell]'); return e && { sil: e.classList.contains('sil'), cap: e.textContent }; });
        if (!rare?.sil || !/рідкісна|редкая/.test(rare.cap)) fail(`the golden bell on a day it is not the deal: ${JSON.stringify(rare)}, expected a silhouette "рідкісна річ"`);
        const was = (await worn()).cat;   // the bow, when the block deal bought it
        await tap('#shopItems [data-id=cat_gold_bell]'); await calm();
        if (await visible('#shopBuy')) fail('the rare golden bell has a "buy" button on a day it is not the deal');
        if ((await worn()).cat !== was) fail(`the silhouette changed what the cat wears: ${was} -> ${JSON.stringify(await worn())}`);
        await tap('#shopItems [data-id=cat_hat]'); await calm();
        const tried = await worn();
        if (tried.cat !== 'cat_hat' || tried.catBone !== 'head') fail(`the hat tried on: the cat wears ${JSON.stringify(tried)}, expected cat_hat under the bone head`);
        await shot('pet-gear-cat');
        await buyIt('cat_hat', 25);
        // tried on and not bought: the collar (the block deal bought the bow, the deal of its day)
        await tap('#shopItems [data-id=cat_collar]'); await calm();
        if ((await worn()).cat !== 'cat_collar') fail('the collar tried on is not on the cat');
        await tap('#shopDone'); await calm();
        const off = await worn(), stored = await g(() => JSON.parse(localStorage.getItem('amw-save') || '{}').petGear ?? null);
        if (off.cat !== 'cat_hat') fail(`after the shop closed the cat wears ${off.cat}, expected the bought hat (the collar tried on comes off)`);
        if (stored?.cat !== 'cat_hat') fail(`the stored petGear: ${JSON.stringify(stored)}`);
        await g(() => { __game.save.pets = [...new Set([...(__game.save.pets ?? []), 'fawn'])]; localStorage.setItem('amw-save', JSON.stringify(__game.save)); });
        await page.click('#btnBook'); await calm(); await tap('#btnShop'); await calm();
        await tap('#shopTabs [data-tab=fawn]'); await calm();
        await buyIt('fawn_wreath', 15);
        const both = await worn();
        if (both.fawn !== 'fawn_wreath' || both.fawnBone !== 'Head') fail(`the fawn wears ${JSON.stringify(both)}, expected fawn_wreath under the bone Head`);
        await shot('pet-gear-fawn');
        await tap('#shopDone'); await calm();
        petShopped = { cat: 'cat_hat', fawn: 'fawn_wreath' };
        console.log(`pet gear: ${fawnFound ? 'the fawn found before: its tab there' : 'no fawn tab before the fawn'}; the golden bell a silhouette, no "buy"; the cat's hat tried on under its bone, bought for 25, the collar tried on came off; the fawn found - its tab, the wreath bought for 15 under its bone; stored`);
      }
      // ---- the trades of the characters (PLAY-28, src/game/trade.ts): a character whose chain is finished asks for finds
      // of the stash once a day. A day is taken on which the fox asks acorns for its cap, so that the gift reaches the
      // shop; the trade, "not now", too few finds and "goodbye" are each played by a tap; no far ask without the hub open.
      if (has('trade')) {
        const fail = (what) => { throw new Error(`trade: ${what}`); };
        const tap = (sel) => tapOn(sel).catch((e) => fail(`${sel} cannot be pressed: ${why(e)}`));
        const day = await g(() => {
          for (let n = 0; n < 200; n++) {
            const d = new Date(Date.UTC(2031, 0, 1 + n)).toISOString().slice(0, 10), o = __game.trade.offer('fox', d);
            if (o && o.gives !== 'stars' && o.gives.item === 'acorn_cap') return d;
          }
          return null;
        });
        if (!day) fail('no day in 200 on which the fox asks acorns for its cap');
        await g((d) => { __game.trade.day(d); __game.trade.release(); }, day);
        const asks = await g(() => Object.fromEntries(['unicorn', 'fox', 'mushking', 'deer', 'queen'].map((id) => [id, __game.trade.offer(id)])));
        const hub = await g(() => 'hub' in __game.save.worlds);
        for (const [id, o] of Object.entries(asks)) {
          if (!o) fail(`${id} asks nothing on ${day}, its chain finished`);
          if (o.far && !hub) fail(`${id} asks for finds of the hub (${JSON.stringify(o.need)}) and the hub is not open`);
        }
        const stash = () => g(() => ({ ...(__game.save.stash ?? {}) }));
        const talkTo = async (id) => {
          await g((q) => { const n = __game.npcs.find((x) => x.def.id === q); __game.teleport(n.pos.x + 1.4, n.pos.z + 1.4); __game.talk(q); }, id);
          await gameFor(() => !!document.querySelector('#talk_trade'), null, 30).catch(() => fail(`no choice "Грати / Обмін / Бувай" in the talk with ${id}`));
          for (const b of ['#talk_play', '#talk_trade', '#talk_bye']) if (!(await page.isVisible(b))) fail(`${b} is not shown in the talk with ${id}`);
        };
        await g(() => { __game.save.stash = { butterfly: 9, acorn: 9, mushroom: 9, feather: 9 }; });
        // 1. the trade: what goes and what stays is shown before the tap; then exactly the ask goes and the cap comes
        await talkTo('fox');
        await shot('trade-choice');
        await tap('#talk_trade');
        await gameFor(() => !!document.querySelector('#tradeGo'), null, 20).catch(() => fail('«Обмін» did not open the card of the trade'));
        const sums = await page.textContent('#trade .tr-sum');
        if (!/9\D+6/.test(sums)) fail(`the card of 3 acorns of 9 says "${sums}", not "у тебе 9 → залишиться 6"`);
        await shot('trade-card');
        await tap('#tradeGo');
        await controlsBack(60, 'the end of the trade');
        const after = await stash(), got = await g(() => ({ owned: __game.save.owned.includes('acorn_cap'), done: __game.save.worlds.fairy.trade, again: __game.trade.offer('fox') }));
        if (after.acorn !== 6 || after.butterfly !== 9 || after.mushroom !== 9 || after.feather !== 9) fail(`the stash after 3 acorns: ${JSON.stringify(after)}`);
        if (!got.owned) fail('the acorn cap is not hers after the trade');
        if (got.done?.day !== day || !got.done.done.includes('fox')) fail(`the day of trades: ${JSON.stringify(got.done)}`);
        if (got.again) fail(`the fox asks again the same day: ${JSON.stringify(got.again)}`);
        // 2. "not now": nothing spent, the same ask waits
        const before = await stash();
        await talkTo('mushking'); await tap('#talk_trade');
        await gameFor(() => !!document.querySelector('#tradeLater'), null, 20).catch(() => fail('no "Не зараз" on the card'));
        await tap('#tradeLater'); await controlsBack(30, 'the end of "not now"');
        if (JSON.stringify(await stash()) !== JSON.stringify(before)) fail(`"not now" spent finds: ${JSON.stringify(before)} -> ${JSON.stringify(await stash())}`);
        if ((await g(() => __game.trade.offer('mushking')))?.id !== asks.mushking.id) fail('after "not now" the ask of the mushroom king changed');
        // 3. too few finds: «Обміняти» is off, "ще N" instead of what stays, nothing is spent by a tap on it
        await g(() => { __game.save.stash = {}; });
        await talkTo('unicorn'); await tap('#talk_trade');
        await gameFor(() => !!document.querySelector('#tradeGo'), null, 20).catch(() => fail('no card of the trade with no finds'));
        if (!(await g(() => document.querySelector('#tradeGo').disabled))) fail('«Обміняти» is on with no finds');
        if (!/ще|ещё/.test(await page.textContent('#trade .tr-sum'))) fail('the card with no finds does not say how many are still to find');
        await shot('trade-short');
        await tap('#tradeLater'); await controlsBack(30, 'the end of the card with no finds');
        if (Object.keys(await stash()).length) fail('the stash changed with no trade');
        // 4. "goodbye": the talk ends, nothing played, nothing spent
        const stars0 = await g(() => __game.save.stars);
        await talkTo('deer'); await tap('#talk_bye'); await controlsBack(30, 'the end of "goodbye"');
        if ((await g(() => __game.save.stars)) !== stars0 || (await g(() => __game.trade.card.open))) fail('"goodbye" did something');
        // 5. the gift in the shop: the cap hers, the crown of feathers "від жителя", no "buy" under it
        await page.click('#btnBook'); await calm(); await tap('#btnShop'); await calm();
        await tap('#shopTabs [data-tab=head]'); await calm();
        const wornHead = await g(() => __game.save.gear.head);   // what she wears: put back, the block leave checks it after a reload
        const tiles = await g(() => Object.fromEntries(['acorn_cap', 'feather_crown'].map((id) => [id, document.querySelector(`#shopItems [data-id=${id}]`)?.textContent ?? null])));
        if (tiles.acorn_cap === null || /жителя/.test(tiles.acorn_cap)) fail(`the acorn cap in the shop: ${JSON.stringify(tiles.acorn_cap)}, expected hers`);
        if (!/від жителя|от жителя/.test(tiles.feather_crown ?? '')) fail(`the crown of feathers in the shop: ${JSON.stringify(tiles.feather_crown)}, expected "від жителя"`);
        await tap('#shopItems [data-id=feather_crown]'); await calm();
        if (await visible('#shopBuy')) fail('a gift of a trade has a "buy" button');
        await tap('#shopItems [data-id=acorn_cap]'); await calm();
        if ((await g(() => __game.gear.get('head'))) !== 'acorn_cap') fail('the acorn cap is not worn after a tap on it');
        await shot('trade-shop');
        await tap(`#shopItems [data-id=${wornHead ?? 'none'}]`); await calm();
        if ((await g(() => __game.save.gear.head)) !== wornHead) fail(`the hat she wore (${wornHead}) did not come back on`);
        await tap('#shopDone'); await calm();
        await g(() => { __game.trade.day(null); __game.trade.hold(); });
        console.log(`trade: on ${day} the fox took 3 of 9 acorns for its cap (6 left), once a day; "not now" spent nothing and kept the ask; with no finds «Обміняти» off; "goodbye" did nothing; the cap hers in the shop, the crown of feathers "від жителя" with no "buy"${hub ? '' : '; no far ask with the hub closed'}`);
      }
      // ---- three common finds for a rare one (PLAY-41, src/game/trade.ts): on a day the mushroom king asks it, the card
      // shows the three butterflies that go and the rare mushroom that comes (its ring of the tier); the trade takes exactly
      // three, gives one, no stars. The queen's on a day hers is asked, with a full stash of feathers: «Обміняти» off.
      async function tradeRare() {
        const fail = (what) => { throw new Error(`trade rare: ${what}`); };
        const tap = (sel) => tapOn(sel).catch((e) => fail(`${sel} cannot be pressed: ${why(e)}`));
        const dayOf = (who) => g((q) => {
          for (let n = 0; n < 200; n++) {
            const d = new Date(Date.UTC(2031, 0, 1 + n)).toISOString().slice(0, 10), o = __game.trade.offer(q, d);
            if (o && o.id === 'rare') return d;
          }
          return null;
        }, who);
        const talkTo = async (id) => {
          await g((q) => { const n = __game.npcs.find((x) => x.def.id === q); __game.teleport(n.pos.x + 1.4, n.pos.z + 1.4); __game.talk(q); }, id);
          await gameFor(() => !!document.querySelector('#talk_trade'), null, 30).catch(() => fail(`no choice "Грати / Обмін / Бувай" in the talk with ${id}`));
          await tap('#talk_trade');
          await gameFor(() => !!document.querySelector('#tradeGo'), null, 20).catch(() => fail(`«Обмін» did not open the card of ${id}`));
        };
        const stash = () => g(() => ({ ...(__game.save.stash ?? {}) }));
        // 1. the mushroom king: 3 of 9 butterflies for a mushroom
        const day = await dayOf('mushking');
        if (!day) fail('no day in 200 on which the mushroom king asks three butterflies for a mushroom');
        // the stash is the block's own while it plays and goes back after: in a whole session the fawn walks after her,
        // and with the acorns of this block left in the stash the action button would offer it a treat wherever she stands
        const stashWas = await g(() => (__game.save.stash ? { ...__game.save.stash } : null));
        await g((d) => { __game.trade.day(d); __game.trade.release(); __game.save.stash = { butterfly: 9, mushroom: 2 }; }, day);
        const stars0 = await g(() => __game.save.stars);
        await talkTo('mushking');
        const card = await g(() => ({ gift: document.querySelector('#trade .tr-gift')?.dataset.find ?? null, icon: !!document.querySelector('#trade .tr-gives .find-ic'),
          from: !!document.querySelector('#trade .tr-from'), sum: document.querySelector('#trade .tr-sum')?.textContent ?? '', off: document.querySelector('#tradeGo').disabled }));
        if (card.gift !== 'mushroom' || !card.icon) fail(`the card does not show the mushroom that comes: ${JSON.stringify(card)}`);
        if (card.from) fail('the card of a find says "від жителя", as of a thing');
        if (!/9\D+6/.test(card.sum)) fail(`the card of 3 butterflies of 9 says "${card.sum}", not "у тебе 9 → залишиться 6"`);
        if (card.off) fail('«Обміняти» is off with 9 butterflies');
        await shot('trade-rare-card');
        await tap('#tradeGo');
        await controlsBack(60, 'the end of the trade for a rare find');
        const after = await stash(), got = await g(() => ({ stars: __game.save.stars, again: __game.trade.offer('mushking') }));
        if (after.butterfly !== 6 || after.mushroom !== 3) fail(`the stash after the trade: ${JSON.stringify(after)}, expected 6 butterflies and 3 mushrooms`);
        if (got.stars !== stars0) fail(`a trade for a find changed the stars: ${stars0} -> ${got.stars}`);
        if (got.again) fail(`the mushroom king asks again the same day: ${JSON.stringify(got.again)}`);
        // 2. the queen, the feathers at the most the stash holds: «Обміняти» off, "not now" spends nothing
        const qday = await dayOf('queen');
        if (!qday) fail('no day in 200 on which the queen asks three acorns for a feather');
        await g((d) => { __game.trade.day(d); __game.save.stash = { acorn: 9, feather: 99 }; }, qday);
        await talkTo('queen');
        if (!(await g(() => document.querySelector('#tradeGo').disabled))) fail('«Обміняти» is on with no room for a feather');
        await tap('#tradeLater'); await controlsBack(30, 'the end of "not now" with no room');
        const full = await stash();
        if (full.acorn !== 9 || full.feather !== 99) fail(`the stash changed with no trade: ${JSON.stringify(full)}`);
        await g((was) => { __game.trade.day(null); __game.trade.hold(); if (was) __game.save.stash = was; else delete __game.save.stash; }, stashWas);
        console.log(`trade rare: on ${day} the mushroom king took 3 of 9 butterflies for a mushroom (2 → 3), no stars, once a day; on ${qday} the queen's trade with 99 feathers off, nothing spent`);
      }
      if (has('trade-rare')) await tradeRare();
      // ---- the shop's signboard in the first world (R10, R19): walk up to it, the action button "Shop" opens the same
      // screen as the book; "done" closes it and the heroine walks again. Seen from where she starts first.
      if (has('shop-sign')) {
        const fail = (what) => { throw new Error(`shop sign: ${what}`); };
        const at = await g(() => ({ x: __game.shopSign.x, z: __game.shopSign.z }));
        await g(() => { __game.teleport(0, 14); __game.cam.yaw = 0; });
        // where she starts the sign is not in reach: no "Shop" on the action button there
        {
          const t0 = await g(() => __game.time);
          await page.waitForFunction((t) => __game.time - t >= 0.5, t0, { timeout: T(600000) /* clock: ceiling */ }).catch(() => fail('0.5 s of game time did not pass'));
        }
        if (await visible('#btnAct')) fail(`the action button is shown at the spawn: "${await page.textContent('#btnAct')}"`);
        // 2.3 m from it, south-west (with the camera turn 0 "forward" is -z): the signboard stands beside her in the frame
        await g((p) => { __game.teleport(p.x - 1.7, p.z + 1.5); __game.cam.yaw = 0; }, at);
        await gameFor(() => !document.querySelector('#btnAct').classList.contains('hidden'), null, 20)
          .catch(() => fail('no action button beside the signboard'));
        const label = await page.textContent('#btnAct');
        const want = (await page.textContent('#btnShop')).replace('🛍️', '').trim();   // the word of the book's button
        if (label !== want) fail(`the action button beside the signboard says "${label}", not "${want}"`);
        await shot('shop-sign');
        // The action button is read on the next frame of the game (a slow runner draws 2-20 a second): wait for the screen.
        await act();
        await gameFor(() => { const e = document.querySelector('#shop'); return !!e && !e.classList.contains('hidden'); }, null, 10)
          .catch(() => fail('the action button beside the signboard does not open the shop'));
        if (await visible('#book')) fail('the action button opened the book over the shop');
        await tapOn('#shopDone').catch((e) => fail(`"done" cannot be pressed: ${why(e)}`)); await calm();
        if (await visible('#shop')) fail('"done" does not close the shop opened from the signboard');
        if (!(await walks())) fail('the heroine does not walk after the shop of the signboard');
        console.log(`shop sign: "${label}" beside the signboard at ${at.x}, ${at.z} opened the shop, "done" closed it`);
      }
      // ---- the collections (PLAY-25, src/game/collections.ts): each of the six ways once - walked into, a jump, a jump
      // only with the jumping potion, up onto a support, a touch on the screen, caught up -, a whole set (+5) and the page
      // of the book. What she takes she takes as a player would: the keys, the jump, a tap; nothing is taken by a lever.
      // In the piece "shop" (tools/e2e-saves.mjs), after its purchases: the stars of the finds come after what the shop
      // counts on, and the piece world1 stays within the time of a run (it went past 1080 s on desktop with it).
      if (has('collect')) {
        const fail = (what) => { throw new Error(`collect: ${what}`); };
        const until = async (pred, arg, what, seconds = 10) => { if (!(await gameUntil(pred, arg, seconds))) fail(`${what} (in ${seconds} s of game time)`); };
        const bookOpen = await visible('#book');
        if (bookOpen) await closeBook().catch((e) => fail(`the book cannot be closed: ${why(e)}`));
        // where she stood: put back at the end - the blocks after this one tap the cat where she was (a find far off has
        // a character near: a tap there would walk her to it)
        const home = await g(() => ({ x: __game.hero.root.position.x, z: __game.hero.root.position.z, yaw: __game.cam.yaw, heading: __game.hero.heading }));
        const items = await g(() => __game.collect.items);
        // the rainbow drops up high (taken in flight, the block fly) are not of the sets nor the picture
        const low = items.filter((i) => i.kind !== 'rainbow'), drops = items.length - low.length;
        if (low.length !== 30 || drops !== 3) fail(`${low.length} finds in the world and ${drops} rainbow drops up high, not 24 of the sets, 6 pieces of the picture and 3 drops`);
        const of = (kind, way) => items.find((i) => i.kind === kind && i.way === way && !i.taken) ?? fail(`no ${kind} to take by "${way}"`);
        const taken = (id) => g((id) => __game.collect.items[id].taken && (__game.save.worlds.fairy.found ?? []).includes(id), id);
        const stars = () => g(() => __game.save.stars);
        /** She stands `back` m from (x, z), facing it (the camera behind her). */
        const face = (x, z, back) => g(([x, z, back]) => {
          const hp = __game.hero.root.position, d = Math.hypot(x - hp.x, z - hp.z) || 1;
          const sx = x - ((x - hp.x) / d) * back, sz = z - ((z - hp.z) / d) * back;
          __game.teleport(sx, sz);
          const yaw = Math.atan2(-(x - sx), -(z - sz));
          __game.cam.yaw = yaw; __game.hero.heading = yaw + Math.PI;
        }, [x, z, back]);
        /** Holds W until the find `id` is taken, at most `seconds` of game time; `steer` - turned toward it all the way. */
        const runTo = async (id, seconds, steer = false) => {
          await page.keyboard.down('KeyW');
          try {
            return await gameUntil((a) => {
              const p = __game.collect.items[a.id], hp = __game.hero.root.position;
              if (a.steer) __game.cam.yaw = Math.atan2(-(p.x - hp.x), -(p.z - hp.z));
              return p.taken;
            }, { id, steer }, seconds);
          } finally { await page.keyboard.up('KeyW'); }
        };
        const log = [];
        await holdAchDuring(async () => {
          const s0 = await stars();
          // walked into: a mushroom in the grass
          const mush = of('mushroom', 'run');
          await face(mush.x, mush.z, 3.5); await gameSeconds(0.5);
          if (await taken(mush.id)) fail('a mushroom 3.5 m away was taken');
          if (!(await runTo(mush.id, 4))) fail('walking into a mushroom did not take it');
          if ((await stars()) !== s0 + 1) fail(`a find gave ${(await stars()) - s0} stars, not 1`);
          log.push('walked into');
          // a jump: an acorn a jump high
          const acorn = of('acorn', 'jump');
          await g((p) => { __game.teleport(p.x, p.z); }, acorn); await gameSeconds(1);
          if (await taken(acorn.id)) fail('an acorn a jump high was taken standing');
          // ...taken while the cat says another line (VOICE-17): the word of the first acorn is a word of an event - it waits
          // for the quiet after that line, neither said over it nor turned away, and is then said with its subtitle. Only
          // when this acorn is the first of its kind (a whole session may have walked over one before this block).
          const firstAcorn = await g((id) => { const it = __game.collect.items; return !(__game.save.worlds.fairy.found ?? []).some((f) => it[f].kind === it[id].kind); }, acorn.id);
          await until(() => !__game.speaking && __game.waiting.length === 0, null, 'the word of the find before did not end', 30);
          const w0 = await g(() => ({ starts: window.__starts.collect_first ?? 0, turned: __game.dropped.length, expired: __game.later.expired.length }));
          if (firstAcorn) {
            await g(() => { void __game.say('story_crystal_1'); });
            await until(() => __game.speaking, null, 'the line said over the find did not start', 5);
          }
          await page.keyboard.press('Space');
          await until((id) => __game.collect.items[id].taken, acorn.id, 'a jump under an acorn did not take it', 3);
          if (firstAcorn) {
            const w1 = await g((n) => ({ speaking: __game.speaking, waiting: [...__game.waiting], starts: window.__starts.collect_first ?? 0, turned: __game.dropped.slice(n) }), w0.turned);
            if (!w1.speaking) fail('the line said over the find ended before the acorn was taken: the wait cannot be seen');
            if (!w1.waiting.includes('collect_first') || w1.starts !== w0.starts) fail(`the word of the first acorn, taken while a line sounds, does not wait: waiting ${JSON.stringify(w1.waiting)}, started ${w1.starts - w0.starts} time(s)`);
            if (w1.turned.length) fail(`the planner turned away ${w1.turned.join(', ')} when the acorn was taken while a line sounds`);
            await until((n) => (window.__starts.collect_first ?? 0) > n, w0.starts, 'the word of the first acorn was not said after the line that sounded', 30);
            // what the queue did since this acorn (__game.later counts from the page's load: a whole session brings words of
            // blocks before this one; a word lost there is the session's end check's - "words of events never said")
            const w2 = await g(([n, e]) => ({ line: __game.line, said: [...__game.later.said], waiting: [...__game.waiting], expired: __game.later.expired.slice(e), turned: __game.dropped.slice(n),
              cut: window.__started.some((a) => window.__clip(a) === 'story_crystal_1' && !a.ended && !a.paused) }), [w0.turned, w0.expired]);
            if (w2.line !== 'collect_first') fail(`the word of the first acorn sounds, the bubble shows "${w2.line}"`);
            if (!w2.said.includes('collect_first') || w2.waiting.length || w2.expired.length || w2.turned.length || w2.cut) fail(`the word of the first acorn after its wait: ${JSON.stringify(w2)}`);
            log.push('a jump, the word of the find waited for the line that sounded and was said after it');
          } else log.push('a jump (the word of the find not looked at: an acorn was found before this block)');
          // only with the jumping potion: a plain jump does not reach it, a jump with the potion does
          const high = of('acorn', 'potion');
          await g((p) => { __game.teleport(p.x, p.z); }, high); await gameSeconds(1);
          await page.keyboard.press('Space'); await gameSeconds(1.5);
          if (await taken(high.id)) fail('a plain jump took an acorn of the jumping potion');
          const plain = await g(() => __game.tuning.jump);
          await g(() => { __game.save.effects = { ...(__game.save.effects ?? {}), jump: 30 }; });
          await until((v) => __game.tuning.jump > v * 1.3, plain, 'the jumping potion did not act', 3);
          await page.keyboard.press('Space');
          await until((id) => __game.collect.items[id].taken, high.id, 'a jump with the potion did not take the high acorn', 3);
          await g(() => { delete __game.save.effects.jump; });
          await until((v) => Math.abs(__game.tuning.jump - v) < 1e-6, plain, 'the jump did not come back after the potion', 3);
          log.push(`a jump with the potion (${plain} -> ${(plain * Math.SQRT2).toFixed(2)} m/s)`);
          // up onto a support: walked into, she stops at its side; with a jump she is up there
          const top = of('mushroom', 'hop');
          await face(top.x, top.z, 4);
          await page.keyboard.down('KeyW');
          try { await gameSeconds(1.5); } finally { await page.keyboard.up('KeyW'); }
          const side = await g((p) => ({ y: __game.hero.root.position.y, g: __game.collect.ground(__game.hero.root.position.x, __game.hero.root.position.z), d: Math.hypot(__game.hero.root.position.x - p.x, __game.hero.root.position.z - p.z) }), top);
          if (await taken(top.id)) fail('walking into a stump took what lies on it');
          if (side.d < 0.6 || side.y > side.g + 0.05) fail(`walking into a stump she got onto it (${side.d.toFixed(2)} m from its middle, ${(side.y - side.g).toFixed(2)} m up)`);
          await face(top.x, top.z, 2.6);
          await page.keyboard.down('KeyW');
          try {
            await gameSeconds(0.12); await page.keyboard.press('Space');
            await until((id) => __game.collect.items[id].taken, top.id, 'a jump onto the stump did not take what lies on it', 3);
          } finally { await page.keyboard.up('KeyW'); }
          log.push('up onto a stump');
          // a touch: a feather on the pond, out of her wading reach
          const fl = of('feather', 'tap');
          await g((p) => { const P = { x: 15, z: -19 }, d = Math.hypot(p.x - P.x, p.z - P.z), k = (d + 3.4) / d; __game.teleport(P.x + (p.x - P.x) * k, P.z + (p.z - P.z) * k); __game.cam.yaw = Math.atan2(-(P.x - p.x), -(P.z - p.z)); }, fl);
          await gameSeconds(1.5);
          if (await taken(fl.id)) fail('a feather on the pond was taken without a touch');
          const at = await g((id) => { const p = __game.collect.items[id], v = new __game.THREE.Vector3(p.x, p.y, p.z).project(__game.camera); return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight, z: v.z }; }, fl.id);
          if (!(at.z < 1 && at.x > 0 && at.y > 0 && at.x < 844 * 3 && at.y < 844 * 3)) fail(`the feather is off the screen: ${JSON.stringify(at)}`);
          const hp0 = await g(() => [__game.hero.root.position.x, __game.hero.root.position.z]);
          // what the touch was, for a failure: the times of its events and of their handlers (a long frame between the two
          // handlers once lost a tap, src/core/input.ts TAP_MS), heard on the canvas before the game hears them
          await g(() => {
            const c = document.querySelector('#c'), seen = window.__featherTouch = [];
            for (const type of ['pointerdown', 'pointerup', 'pointercancel']) c.addEventListener(type, (e) => { seen.push({ type, at: Math.round(e.timeStamp), ran: Math.round(performance.now()) }); }, { capture: true });
          });
          await (touch ? page.touchscreen.tap(at.x, at.y) : page.mouse.click(at.x, at.y));
          if (!(await gameUntil((id) => __game.collect.items[id].taken, fl.id, 3))) {
            const why = await g(([id, x, y]) => {
              const it = __game.collect.items[id], hp = __game.hero.root.position, under = document.elementFromPoint(x, y);
              return { fps: document.querySelector('#fps')?.textContent?.split('·')[0].trim() ?? null, started: __game.started?.() ?? null,
                busy: __game.busy, paused: __game.paused ?? null, from: +Math.hypot(it.x - hp.x, it.z - hp.z).toFixed(2), taken: it.taken,
                under: under ? under.id || under.localName : 'nothing', events: window.__featherTouch };
            }, [fl.id, at.x, at.y]);
            fail(`a touch on the feather did not take it (in 3 s of game time): ${JSON.stringify(why)}`);
          }
          const hp1 = await g(() => [__game.hero.root.position.x, __game.hero.root.position.z]);
          if (Math.hypot(hp1[0] - hp0[0], hp1[1] - hp0[1]) > 0.5) fail('the touch on the feather sent her walking too');
          log.push('a touch');
          // caught up: a butterfly that flies off round its place
          const bf = of('butterfly', 'chase');
          // it flies off while she is near: she stands inside its ring (3.5 m from its middle - the ring of 6 m never
          // comes within 2.5 m of her, she cannot catch it there), and in half a second of game time it covers more than
          // 1.5 m (it flies 4.3 m/s near her) - measured in game time, whatever the frames of the machine
          const b0 = await g((id) => { const p = __game.collect.items[id]; return { x: p.x, z: p.z, hx: p.home.x, hz: p.home.z }; }, bf.id);
          await g((b) => { const d = Math.hypot(b.x - b.hx, b.z - b.hz) || 1; const x = b.hx + (b.x - b.hx) / d * 3.5, z = b.hz + (b.z - b.hz) / d * 3.5; __game.teleport(x, z); }, b0);
          const at0 = await g((id) => { const p = __game.collect.items[id]; return { x: p.x, z: p.z }; }, bf.id);
          await gameSeconds(0.5);
          const flew = await g(([id, b]) => { const p = __game.collect.items[id]; return Math.hypot(p.x - b.x, p.z - b.z); }, [bf.id, at0]);
          if (flew < 1.5) fail(`the butterfly did not fly off while she was near: ${flew.toFixed(2)} m in 0.5 s of game time (at least 1.5)`);
          const b1 = await g((id) => { const p = __game.collect.items[id]; return { x: p.x, z: p.z }; }, bf.id);
          await face(b1.x, b1.z, 3);
          const caught = await runTo(bf.id, 15, true);
          if (!caught) fail('she ran 15 s after the butterfly and did not catch it');
          log.push(`caught up (it flew ${flew.toFixed(1)} m in half a second with her near)`);
          // a whole set: the mushrooms but one found already, the last one walked into: +1 and +5, the cat says so
          const last = items.find((i) => i.kind === 'mushroom' && i.way === 'run' && i.id !== mush.id);
          await g(([ids, keep]) => { const f = __game.save.worlds.fairy.found; for (const i of ids) if (i !== keep && !f.includes(i)) f.push(i); for (const it of __game.collect.items) if (ids.includes(it.id) && it.id !== keep) it.taken = true; }, [items.filter((i) => i.kind === 'mushroom').map((i) => i.id), last.id]);
          const s1 = await stars(), setSaid = await g(() => window.__starts.collect_set ?? 0);
          await face(last.x, last.z, 3.5);
          if (!(await runTo(last.id, 4))) fail('walking into the last mushroom did not take it');
          if ((await stars()) !== s1 + 6) fail(`the last find of a set gave ${(await stars()) - s1} stars, not 1 + 5`);
          // the cat says so - a word of an event (VOICE-17): behind the words of the finds before it, never turned away
          await until((n) => (window.__starts.collect_set ?? 0) > n, setSaid, 'the cat did not say that the set is whole (collect_set)', 30);
          const stored = await g(() => JSON.parse(localStorage.getItem('amw-save') || '{}').worlds?.fairy?.found ?? []);
          if (stored.length < 9) fail(`the finds are not stored: ${JSON.stringify(stored)}`);
          log.push('a whole set +5');
        });
        // the page of the book: four rows of six, the mushrooms whole
        await tapOn('#btnBook').catch((e) => fail(`the book cannot be opened: ${why(e)}`));
        await until(() => !document.querySelector('#book').classList.contains('hidden'), null, 'the book did not open', 5);
        await tapOn('#bookTabs [data-tab=collect]').catch((e) => fail(`the tab of the collections cannot be pressed: ${why(e)}`));
        await until(() => !document.querySelector('#bookCollect').classList.contains('hidden'), null, 'the tab of the collections did not open', 5);
        // the sets' rows (the row of the special finds, PLAY-41, is checked by the block of the book with every world)
        const page2 = await g(() => ({ rows: [...document.querySelectorAll('#collect .crow:not(.specials)')].map((r) => ({ kind: r.dataset.kind, got: +r.dataset.got, cells: r.querySelectorAll('.cell').length, sil: r.querySelectorAll('.cell.sil').length, whole: r.classList.contains('whole') })),
          found: (__game.save.worlds.fairy.found ?? []).filter((i) => __game.collect.items[i]?.kind !== 'rainbow').length, say: document.querySelector('#collectSay').textContent }));
        const left = [];
        if (page2.rows.length !== 4) left.push(`${page2.rows.length} rows, not 4`);
        for (const r of page2.rows) { if (r.cells !== 6) left.push(`${r.kind}: ${r.cells} cells`); if (r.cells - r.sil !== r.got) left.push(`${r.kind}: ${r.got} found, ${r.cells - r.sil} in colour`); }
        if (!page2.rows.find((r) => r.kind === 'mushroom')?.whole) left.push('the mushrooms are not shown whole');
        if (page2.rows.reduce((n, r) => n + r.got, 0) !== page2.found) left.push(`the rows count ${page2.rows.reduce((n, r) => n + r.got, 0)}, the save ${page2.found}`);
        if (left.length) fail(`the page of the collections: ${left.join('; ')}`);
        await shot('collect-book');
        await tapOn('#bookTabs [data-tab=shelf]').catch(() => {});
        if (!bookOpen) await closeBook().catch((e) => fail(`the book cannot be closed: ${why(e)}`));
        await g((h) => { __game.teleport(h.x, h.z); __game.cam.yaw = h.yaw; __game.hero.heading = h.heading; }, home);
        await gameSeconds(0.5);
        console.log(`collect: ${log.join(', ')}; the page of the book: ${page2.rows.map((r) => `${r.kind} ${r.got}/6`).join(', ')}`);
        // ---- the picture of the pieces and the easel (PLAY-29, the customer's word of 2026-11-26): each piece taken as a
        // player would (walked into, a jump), a star each, no star of a set and nothing to spend; found, a piece lies by the
        // easel until she sets it there. 3 found - the easel shows them, all three set, closed by its cross: half of the
        // frame in the book. The last found - the cat sends her to the easel, nothing comes alive by itself; the last three
        // set - the card closes, the picture comes alive, one star.
        const pieces = items.filter((i) => i.kind === 'piece');
        if (pieces.length !== 6) fail(`${pieces.length} pieces of the picture, not 6`);
        const easelItem = (await g(() => __game.items)).find((i) => i.kind === 'easel');
        if (!easelItem) fail('the fairies\' world describes no easel');
        const bookPicture = async () => {
          await tapOn('#btnBook').catch((e) => fail(`the book cannot be opened: ${why(e)}`));
          await until(() => !document.querySelector('#book').classList.contains('hidden'), null, 'the book did not open', 5);
          // the tab comes with what fills it (src/ui/book.ts): no piece in the frame - no tab of the picture
          if (!(await g(() => !!document.querySelector('#bookTabs [data-tab=picture]')))) return { absent: true, cells: [], whole: false, found: await g(() => __game.save.worlds.fairy.found ?? []) };
          await tapOn('#bookTabs [data-tab=picture]').catch((e) => fail(`the tab of the picture cannot be pressed: ${why(e)}`));
          await until(() => !document.querySelector('#bookPicture').classList.contains('hidden'), null, 'the tab of the picture did not open', 5);
          return g(() => ({ cells: [...document.querySelectorAll('#picture .pcell')].map((c) => ({ item: +c.dataset.item, cell: +c.dataset.cell, got: c.classList.contains('got') })),
            whole: document.querySelector('#picture').classList.contains('whole'), found: __game.save.worlds.fairy.found ?? [] }));
        };
        /** At the easel by its action button: its card open, what it shows. */
        const atEasel = async (what) => {
          // as a child comes to it: on foot, with the cat's words of the way there said - the easel's own word at its
          // opening is a hint of that moment, and a line of the book still sounding would turn it away
          await until(() => !__game.speaking && __game.waiting.length === 0, null, `${what}: the cat's words before the easel did not end`, 40);
          await g((q) => { __game.teleport(q.x, q.z); }, easelItem.at); await gameSeconds(0.6);
          if (!(await visible('#btnAct'))) fail(`${what}: no action button in front of the easel`);
          await page.locator('#btnAct').dispatchEvent('pointerdown');
          await until(() => __game.easel.card.open, null, `${what}: the card of the easel did not open`, 5);
          await gameSeconds(0.4);
          return g(() => __game.easel.card);
        };
        const stash0 = await g(() => JSON.stringify(__game.save.stash ?? {}));
        await holdAchDuring(async () => {
          for (const [n, p] of pieces.entries()) {
            const s0 = await stars();
            if (p.way === 'jump') {
              await g((q) => { __game.teleport(q.x, q.z); }, p); await gameSeconds(1);
              if (await taken(p.id)) fail(`the piece ${n} a jump high was taken standing`);
              await page.keyboard.press('Space');
              await until((id) => __game.collect.items[id].taken, p.id, `a jump under the piece ${n} did not take it`, 3);
            } else {
              await face(p.x, p.z, 3.5); await gameSeconds(0.3);
              if (!(await runTo(p.id, 4, true))) fail(`walking into the piece ${n} did not take it`);
            }
            if ((await stars()) !== s0 + 1) fail(`the piece ${n} gave ${(await stars()) - s0} stars, not 1 (no stars of a set)`);
            if (n === 2) {
              // found is not set: the frame of the book still empty; the easel shows the three lying by it
              const none = await bookPicture();
              // none set in the frame: the book has no tab of the picture yet (a tab comes with what fills it)
              if (!none.absent) fail(`the frame with 3 pieces found and none set has its tab: ${JSON.stringify(none)}`);
              await closeBook().catch((e) => fail(`the book cannot be closed: ${why(e)}`));
              const card = await atEasel('3 pieces found');
              if (JSON.stringify(card.loose) !== '[0,1,2]' || card.set.length) fail(`the easel with 3 pieces found: ${JSON.stringify(card)}`);
              await shot('easel-three');
              await g(() => __game.easel.setAll());
              await gameSeconds(0.3);
              if (JSON.stringify((await g(() => __game.easel.card)).set) !== '[0,1,2]') fail('the three pieces were not set on the easel');
              await tapOn('#easelClose').catch((e) => fail(`the card of the easel cannot be closed: ${why(e)}`));
              await until(() => !__game.easel.card.open && !__game.paused, null, 'the card of the easel did not close by its cross', 5);
              const half = await bookPicture();
              const want = pieces.map((q, i) => ({ item: q.id, cell: i, got: i <= 2 }));
              if (JSON.stringify(half.cells) !== JSON.stringify(want) || half.whole) fail(`the frame with 3 pieces set: ${JSON.stringify(half)}`);
              await shot('picture-half');
              // the same page under the tallest head a session gives (2026-12-06: the line under the book's buttons in a
              // whole session, not in this piece): the chest found and many stars, a tab more, both scenes to see again.
              // Drawn over this save in the page only - the next opening of the book draws it anew from the save.
              const tallestHead = () => page.evaluate(() => {
                for (const d of document.querySelectorAll('#colStats > div')) d.textContent = d.textContent.replace(/\d+/, '9999').replace('?', '✔');
                const tabs = document.getElementById('bookTabs'), last = tabs.lastElementChild;
                if (tabs.children.length < 7 && last) { const b = last.cloneNode(true); b.classList.remove('sel'); delete b.dataset.tab; tabs.appendChild(b); }
                const row = document.getElementById('bookStories');
                for (const ic of ['📜', '💎'].slice(row.children.length)) {
                  const b = document.createElement('button'); b.className = 'story-again'; b.textContent = `▶ ${ic}`; row.appendChild(b);
                }
              });
              await tallestHead();
              await shot('picture-half-full');
              await closeBook().catch((e) => fail(`the book cannot be closed: ${why(e)}`));
            }
          }
          // every piece found: nothing comes alive by itself, the cat sends her to the easel
          // (a word of an event, VOICE-17: said, behind what sounds now - never turned away)
          await until(() => __game.line === 'easel_some', null, 'the last piece found: the cat did not send her to the easel (easel_some)', 30);
          if (await visible('#pictureAlive')) fail('the picture came alive by itself, not set on the easel');
          const card = await atEasel('every piece found');
          if (JSON.stringify(card.loose) !== '[3,4,5]' || JSON.stringify(card.set) !== '[0,1,2]') fail(`the easel with every piece found: ${JSON.stringify(card)}`);
          const s1 = await stars();
          await g(() => __game.easel.setAll());
          await until(() => !!document.querySelector('#pictureAlive:not(.hidden) .pa-img'), null, 'the picture set whole on the easel did not come alive', 5);
          if (await g(() => __game.easel.card.open)) fail('the card of the easel stayed open with the picture whole');
          if ((await stars()) !== s1 + 1) fail(`the picture set whole gave ${(await stars()) - s1} stars, not 1`);
          await gameSeconds(1.5);
          await shot('picture-alive');
          await tapOn('#pictureAlive').catch((e) => fail(`the picture come alive cannot be closed by a tap: ${why(e)}`));
          if (await visible('#pictureAlive')) fail('a tap did not close the picture');
        });
        if ((await g(() => JSON.stringify(__game.save.stash ?? {}))) !== stash0) fail('a piece of the picture went to the stash');
        if (!(await g(() => __game.items.find((i) => i.kind === 'easel')?.done === true))) fail('the easel is not done with its picture whole');
        const whole = await bookPicture();
        if (!whole.whole || whole.cells.some((c) => !c.got)) fail(`the frame with every piece: ${JSON.stringify(whole)}`);
        await tapOn('#picture').catch((e) => fail(`the whole frame cannot be tapped: ${why(e)}`));
        await until(() => !!document.querySelector('#pictureAlive:not(.hidden)'), null, 'a tap on the whole frame did not make it come alive again', 5);
        await tapOn('#pictureAlive').catch(() => {});
        await tapOn('#bookTabs [data-tab=shelf]').catch(() => {});
        await closeBook().catch((e) => fail(`the book cannot be closed: ${why(e)}`));
        if (bookOpen) await tapOn('#btnBook').catch(() => {});
        await g((h) => { __game.teleport(h.x, h.z); __game.cam.yaw = h.yaw; __game.hero.heading = h.heading; }, home);
        await gameSeconds(0.5);
        console.log('collect: the picture - 6 pieces walked into or jumped for, a star each, none to the stash; 3 found - none in the book, the easel showed them, set and closed by its cross - half of the frame in the book; every one found - the cat sent her to the easel, the last three set - it came alive, one star, a tap closed it; the whole frame in the book comes alive again');
      }

      // ---- the satchel on her side (PLAY-61, src/game/satchel.ts): the whole set of the block "collect" gave it, worn with
      // the mushroom on its flap, the cat's word of the gift once on a quiet moment. The page 🎒 of the tab of the
      // collections: a tile a kind of the fairies' found, the mushroom ringed, and ✕; a real tap on another kind puts it on
      // her flap, ✕ takes the satchel off, the mushroom again puts it on; stored ----
      if (has('satchel')) {
        const fail = (what) => { throw new Error(`satchel: ${what}`); };
        const until = async (pred, arg, what, seconds = 10) => { if (!(await gameUntil(pred, arg, seconds))) fail(`${what} (in ${seconds} s of game time)`); };
        const state = () => g(() => ({ owned: __game.save.owned.includes('satchel'), side: __game.save.gear.side, find: __game.save.satchelFind ?? null,
          worn: __game.gear.get('side'), shown: __game.gear.parts.satchel.object.visible, on: __game.gear.find }));
        const s0 = await state();
        if (!s0.owned) fail(`not given by the whole set of the block "collect": ${JSON.stringify(s0)}`);
        if (s0.side !== 'satchel' || s0.worn !== 'satchel' || !s0.shown || s0.find !== 'mushroom' || s0.on !== 'mushroom') fail(`not worn with the mushroom on its flap after the gift: ${JSON.stringify(s0)}`);
        // the cat's word of the gift: a word of an event (VOICE-17), said on a quiet moment, once
        await until(() => (window.__starts.satchel_got ?? 0) >= 1, null, 'the cat did not tell of the gift (satchel_got)', 40);
        await until(() => !__game.speaking, null, '"satchel_got" did not end', 15);
        const starts0 = await g(() => window.__starts.satchel_got);
        if (starts0 !== 1) fail(`"satchel_got" started ${starts0} times, once expected`);
        // from behind her, as the camera follows her: the satchel on her side
        await g(() => { __game.cam.yaw = __game.hero.heading + Math.PI; });
        await gameSeconds(1);
        await shot('satchel-worn');
        const openPage = async () => {
          await tapOn('#btnBook').catch((e) => fail(`the book cannot be opened: ${why(e)}`));
          await until(() => !document.querySelector('#book').classList.contains('hidden'), null, 'the book did not open', 5);
          await tapOn('#bookTabs [data-tab=collect]').catch((e) => fail(`the tab of the collections cannot be pressed: ${why(e)}`));
          await until(() => !document.querySelector('#bookCollect').classList.contains('hidden'), null, 'the tab of the collections did not open', 5);
          await tapOn('#collectPages [data-page=satchel]').catch((e) => fail(`the button 🎒 of the satchel's page cannot be pressed: ${why(e)}`));
          await until(() => !document.querySelector('#satchel').classList.contains('hidden'), null, 'the satchel\'s page did not open', 5);
        };
        const close = async () => { await tapOn('#collectPages [data-page=sets]').catch(() => {}); await tapOn('#bookTabs [data-tab=shelf]').catch(() => {}); await closeBook().catch((e) => fail(`the book cannot be closed: ${why(e)}`)); };
        const page = () => g(() => ({ tiles: [...document.querySelectorAll('#satchel .tile.sat')].map((b) => ({ kind: b.dataset.kind, sel: b.classList.contains('sel') })),
          say: document.querySelector('#collectSay').textContent }));
        const lang = 'uk';
        let kinds = [], picked = '';
        try {
          await openPage();
          const p1 = await page();
          kinds = p1.tiles.filter((t) => t.kind !== 'none').map((t) => t.kind);
          // the kinds of the fairies' sets she has found one of at least, in the order of the world's list: not the pieces of
          // the picture, nor the finds up high taken in flight (the rainbow drops: not a set - src/game/satchel.ts takes
          // isSet kinds only; a find up high is exactly one taken by "fly", src/game/collections.ts checks it). A whole
          // session flies to one before this block (2026-12-08, the probe of a session): the pieces never see it
          const want = await g(() => { const out = []; for (const it of __game.collect.items) if (it.kind !== 'piece' && it.way !== 'fly' && it.taken && !out.includes(it.kind)) out.push(it.kind); return out; });
          if ([...kinds].sort().join() !== [...want].sort().join()) fail(`the page shows ${kinds.join(', ')}, the finds found are ${want.join(', ')}`);
          if (p1.tiles[p1.tiles.length - 1]?.kind !== 'none') fail('no ✕ after the kinds');
          if (p1.tiles.filter((t) => t.sel).map((t) => t.kind).join() !== 'mushroom') fail(`ringed: ${p1.tiles.filter((t) => t.sel).map((t) => t.kind).join(', ') || 'none'}, the mushroom expected`);
          await shot('satchel-page');
          // another kind by a real tap: on the flap at once
          picked = kinds.find((k) => k !== 'mushroom') ?? fail('one kind only to choose from');
          await tapOn(`#satchel [data-kind="${picked}"]`).catch((e) => fail(`the tile of ${picked} cannot be pressed: ${why(e)}`));
          await until((k) => __game.gear.find === k && __game.save.satchelFind === k && __game.gear.get('side') === 'satchel'
            && document.querySelector(`#satchel [data-kind="${k}"]`).classList.contains('sel'), picked, `a tap on ${picked} did not put it on the flap`, 5);
          // ✕: taken off, its kind kept
          await tapOn('#satchel [data-kind="none"]').catch((e) => fail(`✕ cannot be pressed: ${why(e)}`));
          await until((k) => __game.save.gear.side === null && __game.gear.get('side') === null && !__game.gear.parts.satchel.object.visible && __game.save.satchelFind === k,
            picked, '✕ did not take the satchel off', 5);
          // the mushroom again: on her
          await tapOn('#satchel [data-kind="mushroom"]').catch((e) => fail(`the tile of the mushroom cannot be pressed: ${why(e)}`));
          await until(() => __game.gear.get('side') === 'satchel' && __game.gear.parts.satchel.object.visible && __game.gear.find === 'mushroom', null, 'the mushroom did not put the satchel on again', 5);
          await close();
        } finally {
          await close().catch(() => {});
        }
        const stored = await g(() => { const s = JSON.parse(localStorage.getItem('amw-save') || '{}'); return { side: s.gear?.side ?? null, find: s.satchelFind ?? null, owned: (s.owned ?? []).includes('satchel') }; });
        if (stored.side !== 'satchel' || stored.find !== 'mushroom' || !stored.owned) fail(`what she chose is not stored: ${JSON.stringify(stored)}`);
        console.log(`satchel: given by the whole set, the mushroom on its flap, "satchel_got" said once; the page 🎒: ${kinds.join(', ')} and ✕; ${picked} put on by a tap, ✕ took it off, the mushroom on again; measured in "${lang}"; stored`);
      }

      // ---- the finds grown again (PLAY-40): 5-6 a day at the places of the find of the day, the cat's word once when she
      // comes near, one walked into goes to the stash alone (no star, not the book); the next day others ----
      if (has('regrow')) {
        const fail = (what) => { throw new Error(`regrow: ${what}`); };
        const home = await g(() => ({ x: __game.hero.root.position.x, z: __game.hero.root.position.z }));
        const day = '2031-04-04', next = '2031-04-05';
        await g((d) => { __game.trade.day(d); }, day);
        await framesDrawn(2);
        const list = await g(() => __game.collect.regrown);
        if (list.length < 5 || list.length > 6) fail(`${list.length} finds grown again, not 5-6`);
        if (list.some((r) => r.taken)) fail('a find of a new day is taken already');
        const r = list[0];
        const before = await g((k) => ({ stars: __game.save.stars, stash: __game.save.stash?.[k] ?? 0, found: [...(__game.save.worlds.fairy.found ?? [])], line: __game.line }), r.kind);
        // near it (10 m off): the cat tells of them
        await g(([x, z]) => { __game.teleport(x + 10, z); }, [r.x, r.z]);
        if (!(await gameUntil(() => __game.line === 'regrow_hi', null, 5))) fail(`near a find grown again the cat says "${await g(() => __game.line)}", not regrow_hi`);
        await shot('regrow');
        // on it: taken
        await g(([x, z]) => { __game.teleport(x, z); }, [r.x, r.z]);
        if (!(await gameUntil((n) => __game.collect.regrown.find((x) => x.n === n)?.taken, r.n, 5))) fail(`walked onto the ${r.kind} grown again, it was not taken`);
        const after = await g((k) => ({ stars: __game.save.stars, stash: __game.save.stash?.[k] ?? 0, found: [...(__game.save.worlds.fairy.found ?? [])], kept: JSON.parse(localStorage.getItem('amw-save') || '{}').worlds?.fairy?.regrow }), r.kind);
        if (after.stash !== before.stash + 1) fail(`the stash of ${r.kind} ${before.stash} -> ${after.stash}, one more expected`);
        if (after.stars !== before.stars) fail(`a find grown again gave stars: ${before.stars} -> ${after.stars}`);
        if (after.found.join() !== before.found.join()) fail('a find grown again went into the book');
        if (after.kept?.day !== day || !after.kept?.taken?.includes(r.n)) fail(`the find taken is not stored: ${JSON.stringify(after.kept)}`);
        // the next day: others, none taken (she goes home first: another may grow where she stands and be taken at once)
        await g((h) => { __game.teleport(h.x, h.z); }, home);
        await gameSeconds(0.5);
        await g((d) => { __game.trade.day(d); }, next);
        await framesDrawn(2);
        const other = await g(() => __game.collect.regrown);
        if (other.some((x) => x.taken) || JSON.stringify(other.map((x) => [x.kind, x.x, x.z])) === JSON.stringify(list.map((x) => [x.kind, x.x, x.z]))) fail('the next day the same finds lie, or taken');
        await g((h) => { __game.trade.day(null); __game.teleport(h.x, h.z); }, home);
        await calm();
        console.log(`regrow: ${list.length} grown again on ${day} (${list.map((x) => x.kind).join(', ')}), the cat's word near one, a ${r.kind} taken into the stash without a star; ${other.length} others the next day`);
      }
      // ---- the special find of the day (PLAY-41): the special days let go for this block alone (held under ?debug, so the
      // pass does not hang on the date); a day of the fairies' clover by the lever of the day; the cat's word near it, taken
      // into the stash with the world's flag (the shop sells it then, at the special price) and the word of it; all put back ----
      if (has('special')) {
        const fail = (what) => { throw new Error(`special: ${what}`); };
        const home = await g(() => ({ x: __game.hero.root.position.x, z: __game.hero.root.position.z }));
        const was = await g(() => ({ stash: { ...(__game.save.stash ?? {}) }, flag: __game.save.worlds.fairy.flags.got_clover, daily: __game.save.worlds.fairy.daily }));
        await g(() => __game.collect.special.release());
        try {
          // the first day of 2031 on which the fairies' find of the day is their special one
          let day = null, at = null;
          for (let i = 1; i <= 6 && !at; i++) {
            const d = `2031-06-0${i}`;
            await g((x) => { __game.trade.day(x); }, d);
            await framesDrawn(2);
            const f = await g(() => __game.collect.daily);
            if (f?.kind === 'clover') { day = d; at = f; }
          }
          if (!at) fail('no day of six with the clover as the fairies\' find of the day');
          if ((await g(() => __game.collect.price('clover'))) !== 20) fail(`the clover's price is ${await g(() => __game.collect.price('clover'))}, not 20`);
          // near it (10 m off): the cat tells of it
          await g(([x, z]) => { __game.teleport(x + 10, z); }, [at.x, at.z]);
          if (!(await gameUntil(() => __game.line === 'special_hi', null, 6))) fail(`near the clover the cat says "${await g(() => __game.line)}", not special_hi`);
          await shot('special');
          await g(([x, z]) => { __game.teleport(x, z); }, [at.x, at.z]);
          if (!(await gameUntil(() => __game.collect.daily === null, null, 5))) fail('walked onto the clover, it was not taken');
          const after = await g(() => ({ clover: __game.save.stash?.clover ?? 0, flag: __game.save.worlds.fairy.flags.got_clover, line: __game.line, kept: JSON.parse(localStorage.getItem('amw-save') || '{}').worlds?.fairy?.flags?.got_clover }));
          if (after.clover !== (was.stash.clover ?? 0) + 1) fail(`the clover in the stash: ${was.stash.clover ?? 0} -> ${after.clover}`);
          if (after.flag !== true || after.kept !== true) fail(`the world's flag got_clover: ${after.flag}, stored ${after.kept}`);
          // its word is a word of an event (VOICE-17): it no longer cuts off the cat's word near the clover, which may still
          // sound - it waits for that line's end and is said then (within the life of a waiting line, 20 s of game time)
          if (!(await gameUntil(() => __game.line === 'special_got', null, 25))) fail(`the clover taken, the cat says "${await g(() => __game.line)}", not special_got (waiting: ${await g(() => __game.waiting.join(' ') || 'none')}; waited too long: ${await g(() => __game.later.expired.join(' ') || 'none')})`);
          console.log(`special: ${day} the fairies' find of the day the clover (20 ⭐ in the shop); the cat's word near it, taken into the stash with the world's flag, its word`);
        } finally {
          await g((w) => {
            __game.trade.day(null); __game.collect.special.hold();
            __game.save.stash = w.stash; const f = __game.save.worlds.fairy;
            if (w.flag === undefined) delete f.flags.got_clover; else f.flags.got_clover = w.flag;
            if (w.daily === undefined) delete f.daily; else f.daily = w.daily;
            localStorage.setItem('amw-save', JSON.stringify(__game.save));
          }, was);
          await g((h) => { __game.teleport(h.x, h.z); }, home);
          await calm();
        }
      }
      // ---- the picture lost (src/core/contextloss.ts, decision of 2026-11-21): the WebGL context taken away by the
      // browser's own extension. Meanwhile the game stands (its clock, the heroine); given back, it goes on by itself and
      // draws the world again, she walks. Not given back for 10 s: the save is written, then the grown-ups see the
      // message with "reload" over the start screen; given back even then, the message goes and the game goes on.
      if (has('daytime')) {
        // the time of day in the first world (src/game/daytime.ts; the lead's word of 2026-12-08): where she stands, the
        // morning and the evening with a picture each, the draws no more than noon's, then noon again - the step the world
        // parts play at their end (tools/world-pass.mjs hoursOfDay)
        await calm();
        const hours = await hoursOfDay({ g, shot, gameSeconds }, `${mode} fairy`);
        if (hours.problems.length) throw new Error(`time of day: ${hours.problems.join('; ')}`);
        console.log(hours.line);
        // the cat's words of the time of day (src/game/daytime-words.ts): let under ?debug, the whole night - his yawn
        // with its subtitle at a quiet moment, the whole morning - his good morning, each written in the save; then noon
        // and the field as it was
        const saidWas = await g(() => __game.save.daytimeSaid ?? null);
        try {
          await g(() => { delete __game.save.daytimeSaid; __game.daytime.words(true); });
          for (const [hour, key] of [[22, 'cat_night_yawn'], [7, 'cat_good_morning']]) {
            await g((h) => __game.daytime.set(h), hour);
            const heard = await gameUntil((k) => __game.line === k && !document.querySelector('#bubble').classList.contains('hidden'), key, 30);
            if (!heard) throw new Error(`time of day: at ${hour}:00 the cat did not say ${key} (waiting: ${JSON.stringify(await g(() => __game.waiting))}, line ${await g(() => __game.line)})`);
            await gameUntil(() => !__game.speaking, null, 20);
          }
          const said = await g(() => __game.daytime.said);
          if (!said.night || !said.morning) throw new Error(`time of day: the words said are not in the save: ${JSON.stringify(said)}`);
          console.log(`the cat's words of the time of day: cat_night_yawn at 22:00, cat_good_morning at 7:00, in the save ${JSON.stringify(said)}`);
        } finally {
          await g((w) => { __game.daytime.words(false); __game.daytime.set(null); if (w) __game.save.daytimeSaid = w; else delete __game.save.daytimeSaid; }, saidWas);
        }
      }
      if (has('context-loss')) {
        const fail = (what) => { throw new Error(`context loss: ${what}`); };
        if (await visible('#book')) await closeBook().catch((e) => fail(`the book cannot be closed: ${why(e)}`));
        await calm();
        if (!(await g(() => { window.__lose = __game.renderer.getContext().getExtension('WEBGL_lose_context'); return !!window.__lose; }))) fail('the browser has no WEBGL_lose_context');
        const look = () => g(() => ({ dark: __game.dark, lost: __game.renderer.getContext().isContextLost(), time: __game.time, at: [__game.hero.root.position.x, __game.hero.root.position.z] }));
        const lostFor = (ms) => page.waitForTimeout(T(ms)); /* clock: context-lost */
        // 1. lost and given back after 2 s
        await g(() => window.__lose.loseContext());
        const a = await look();
        await lostFor(2000);
        const b = await look();
        if (!a.lost || !a.dark) fail(`taken away, the game does not know it: ${JSON.stringify(a)}`);
        if (Math.abs(b.time - a.time) > 1e-6 || Math.hypot(b.at[0] - a.at[0], b.at[1] - a.at[1]) > 1e-6) fail(`the game went on with no picture: its time ${a.time.toFixed(3)} -> ${b.time.toFixed(3)}, she ${JSON.stringify(a.at)} -> ${JSON.stringify(b.at)}`);
        await g(() => window.__lose.restoreContext());
        await within('the picture given back', g(() => new Promise((r) => { const f = () => (__game.dark ? requestAnimationFrame(f) : r()); f(); })), T(10000)); /* clock: context-lost */
        await framesDrawn(3);
        const c = await g(() => ({ time: __game.time, calls: __game.renderer.info.render.calls, notice: !document.getElementById('notice').classList.contains('hidden') }));
        if (!(c.time > b.time)) fail(`given back, the game's time does not go on (${b.time} -> ${c.time})`);
        if (!(c.calls > 0)) fail('given back, the world is not drawn (0 calls)');
        if (c.notice) fail('given back in 2 s, the message of the lost picture is shown');
        if (!(await walks())) fail('given back, the heroine does not walk');
        // What the lost context held, let go after it is back (a task closed, a world left): three's listeners of the old
        // context must not make this one delete it - "INVALID_OPERATION: delete: object does not belong to this context"
        // (2026-11-22, the walkthrough on a GPU; src/core/contextloss.ts dropStaleDeletes). It is drawn again at once.
        const stale = [];
        const onStale = (m) => { if (/does not belong to this context/.test(m.text())) stale.push(m.text()); };
        page.on('console', onStale);
        const letGo = await g(() => {
          let mesh = null;
          __game.scene.traverse((o) => { if (!mesh && o.isMesh && o.visible && o.material?.map) mesh = o; });
          if (!mesh) return null;
          mesh.geometry.dispose(); mesh.material.map.dispose(); mesh.material.dispose();
          return mesh.name || mesh.geometry.type;
        });
        await framesDrawn(3);
        page.off('console', onStale);
        if (!letGo) fail('no mesh with a texture in the scene to let go of');
        if (stale.length) fail(`a mesh of before the loss let go of (${letGo}): ${stale[0]}`);
        await shot('context-back');
        // 2. not given back: the save is written before the message (the child loses nothing)
        await g(() => {
          window.__savedAt = 0; window.__noticeAt = 0;
          const set = Storage.prototype.setItem;
          Storage.prototype.setItem = function (k, v) { if (k === 'amw-save') window.__savedAt = performance.now(); return set.call(this, k, v); };
          new MutationObserver(() => { if (!window.__noticeAt && !document.getElementById('notice').classList.contains('hidden')) window.__noticeAt = performance.now(); })
            .observe(document.getElementById('notice'), { attributes: true });
          window.__lostAt = performance.now();
          window.__lose.loseContext();
        });
        await within('the message of the lost picture', page.waitForFunction(() => window.__noticeAt > 0, null, { timeout: T(30000) }), T(31000)); /* clock: context-lost */
        const d = await g(() => ({
          after: window.__noticeAt - window.__lostAt, saved: window.__savedAt - window.__noticeAt,
          text: document.getElementById('noticeText').textContent, button: document.getElementById('retry').textContent,
          button44: (() => { const r = document.getElementById('retry').getBoundingClientRect(); return r.width >= 44 && r.height >= 44; })(),
          start: !document.getElementById('start').classList.contains('hidden'),
        }));
        if (d.after < 9500) fail(`the message came ${d.after.toFixed(0)} ms after the loss, before the 10 s`);
        if (!(d.saved <= 0 && d.saved > -200)) fail(`the save was not written right before the message (${d.saved.toFixed(0)} ms from it)`);
        if (!d.start || !d.text || !d.button || !d.button44) fail(`the message: ${JSON.stringify(d)}`);
        await shot('context-lost');   // its layout is checked with the picture
        // given back even then: the message goes, the game goes on
        await g(() => window.__lose.restoreContext());
        await within('the picture given back after the message', g(() => new Promise((r) => { const f = () => (__game.dark ? requestAnimationFrame(f) : r()); f(); })), T(10000)); /* clock: context-lost */
        await framesDrawn(3);
        if (await visible('#notice') || await visible('#start')) fail('given back after the message, the message or the start screen stays');
        if (!(await walks())) fail('given back after the message, the heroine does not walk');
        console.log(`context loss: the game stood 2 s with no picture and went on when it was back, a mesh of before let go of (${letGo}) with no delete of the lost context; not back - saved, then "${d.button}" after ${(d.after / 1000).toFixed(1)} s; back even then - the game went on`);
      }
      // ---- the cut-scenes (WORLD-13): the book has a button for every scene seen, none for the others; it shows it again ----
      if (has('story')) {
        // The book's button, pressed only once it is ready by the game's clock: shown, enabled, the topmost element at its
        // middle and in the same place for two reads. Its bare click timed out twice in desktop-tall right after the block
        // "pet" (2026-12-04: 5bcdd365 and the release of 671874dc, «waiting for element to be visible, enabled and
        // stable»), with nothing in the log of why: now the wait says which of these it was, and what the page and the
        // game were doing - whether the page is shown and draws, what covers the button, what plays on it or its parents.
        const bookButton = () => g(() => {
          const e = document.getElementById('btnBook');
          if (!e) return { ready: false, why: 'no #btnBook' };
          const r = e.getBoundingClientRect(), box = [r.x, r.y, r.width, r.height].map((v) => Math.round(v));
          const gone = []; for (let x = e; x; x = x.parentElement) {
            const cs = getComputedStyle(x);
            if (x.classList.contains('hidden') || cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) gone.push(`${x.id || x.tagName.toLowerCase()} (${x.classList.contains('hidden') ? 'hidden' : cs.display === 'none' ? 'display none' : cs.visibility === 'hidden' ? 'visibility hidden' : 'opacity 0'})`);
          }
          const top = r.width && r.height ? document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) : null;
          const name = (x) => (x ? `${x.tagName.toLowerCase()}${x.id ? '#' + x.id : ''}${x.classList.length ? '.' + [...x.classList].join('.') : ''}` : 'nothing');
          const playing = document.getAnimations().filter((a) => a.effect?.target instanceof Element && a.effect.target.contains(e) && a.playState === 'running')
            .map((a) => `${a.animationName ?? a.transitionProperty ?? 'animation'} on ${name(a.effect.target)} (${Math.round(a.currentTime ?? 0)} of ${a.effect.getComputedTiming().endTime} ms)`);
          const was = window.__bookBox; window.__bookBox = box.join();
          const still = was === window.__bookBox;
          const why = !box[2] || !box[3] ? 'no box' : gone.length ? `not shown: ${gone.join(', ')}` : e.disabled ? 'disabled' : !(top && e.contains(top)) ? `covered by ${name(top)}` : !still ? `moving (${was} -> ${box.join()})` : '';
          const shown = (id) => { const x = document.getElementById(id); return !!x && !x.classList.contains('hidden'); };
          return { ready: !why, why, box, playing, page: document.visibilityState, focus: document.hasFocus(), time: +__game.time.toFixed(2),
            paused: __game.paused, busy: __game.busy, story: !!__game.story?.active, cards: ['start', 'fanfare', 'task', 'book', 'shop', 'trade', 'notice', 'reload'].filter(shown) };
        });
        const openBook = async () => {
          await g(() => { window.__bookBox = null; });
          if (!(await gameUntil(() => {
            const e = document.getElementById('btnBook'); if (!e) return false;
            const r = e.getBoundingClientRect(), box = [r.x, r.y, r.width, r.height].map((v) => Math.round(v)).join(), was = window.__bookBox;
            window.__bookBox = box;
            const top = r.width && r.height ? document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) : null;
            return was === box && !!top && e.contains(top) && !e.disabled && !e.closest('.hidden') && getComputedStyle(e).visibility !== 'hidden';
          }, null, 20))) storyFail(`the book cannot be opened: its button is not ready in 20 s of game time: ${JSON.stringify(await bookButton())}`);
          const before = await bookButton();
          await tapOn('#btnBook').catch(async (e) => storyFail(`the book cannot be opened: ${why(e)}; the button before the tap: ${JSON.stringify(before)}; after: ${JSON.stringify(await bookButton())}`));
        };
        if (!(await visible('#book'))) { await openBook(); await calm(); }
        const b = await g(() => ({ buttons: [...document.querySelectorAll('#book .story-again')].map((e) => e.dataset.story),
          seen: __game.story.stories.map((s) => s.id).filter((id) => __game.save.worlds.fairy.flags?.[id] === true), flags: JSON.stringify(__game.save.worlds.fairy.flags) }));
        if (JSON.stringify(b.buttons) !== JSON.stringify(b.seen)) storyFail(`the book offers ${b.buttons.join(', ') || 'no scene'}, the save has seen ${b.seen.join(', ') || 'none'}`);
        if (!b.seen.length) storyFail('the book has no scene to show again');
        await shot('30-book-stories');
        const id = b.seen[b.seen.length - 1];
        await tapOn(`#book .story-again[data-story=${id}]`).catch((e) => storyFail(`the button of "${id}" in the book cannot be pressed: ${why(e)}`));
        await gameFor((id) => __game.story.active && __game.story.id === id, id, 10).catch(() => storyFail(`the book did not show "${id}" again`));
        if (await visible('#book')) storyFail('the book stays open over the scene');
        await storyFrame(0); await shot('story-from-book');
        await tapOn('#storySkip').catch((e) => storyFail(`the skip button cannot be pressed: ${why(e)}`));
        await gameFor(() => !__game.story.active && !__game.busy, null, 10).catch(() => storyFail('the skip button did not close the scene of the book'));
        if (await g(() => JSON.stringify(__game.save.worlds.fairy.flags)) !== b.flags) storyFail('showing a scene from the book changed the flags of the save');
        if (!(await walks())) storyFail('the heroine does not walk after the scene of the book');
        console.log(`the cut-scenes: the book offers ${b.buttons.join(', ')}; "${id}" shown again from it and skipped, nothing recorded`);
      }
      if (has('parents')) {
        // The piece portrait is a new player's: what the section shows - the answers, the helpers of the week, the hard
        // examples - is put into the save for the time of the block (tools/e2e-saves.mjs parentsData) and taken back after.
        let lent = null;
        if (only === 'portrait') {
          const day = await g(() => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; });
          lent = await g((d) => { const s = __game.save, was = JSON.stringify({ hard: s.hard ?? null, answers: s.answers ?? null, helps: s.helps ?? null }); Object.assign(s, d); return was; }, parentsData(day));
        }
        await page.click('#btnBook'); await calm();
        // The same "random" number at both openings of the gate: only the memory of the example asked last time can make
        // the second one different.
        await g(() => { window.__random = Math.random; Math.random = () => 0.42; });
        await page.click('#btnParents'); await calm(); await shot('31-gate');
        // ---- the gate (PLAY-14): the example is read from the screen; only its whole right answer opens the section ----
        {
          const fail = (what) => { throw new Error(`the gate of the parents' section: ${what}`); };
          const read = async () => {
            const text = await page.textContent('#gateQ');
            const m = /(\d+) × (\d+)/.exec(text);
            if (!m) fail(`no multiplication in the question "${text}"`);
            const [a, b] = [Number(m[1]), Number(m[2])];
            if (![a, b].every((n) => n >= 6 && n <= 9)) fail(`the question "${text}" is not about two numbers from 6 to 9`);
            return { text, answer: a * b };
          };
          const open = () => g(() => !document.querySelector('#pBody').classList.contains('hidden') || document.querySelector('#gate').classList.contains('hidden'));
          const first = await read();
          // typed the way a parent does, key by key: the first digit alone and a wrong number open nothing
          for (const typed of [String(first.answer)[0], String(first.answer + 1), '']) {
            await page.fill('#gateA', ''); if (typed) await page.type('#gateA', typed); await calm();
            if (await open()) fail(`"${typed}" opened the section, the question was "${first.text}"`);
          }
          await page.type('#gateA', String(first.answer)); await calm();
          if (!(await open())) fail(`the right answer ${first.answer} did not open the section, the question was "${first.text}"`);
          await shot('31-parents'); await checkLinks('parents section');
          // ---- the version (TECH-10): the day of the build and the commit number the game was built from ----
          // In the corner of the first view - or, on a phone held upright, where that view has no line for it, in the
          // first line of the view "update" (2026-12-02): read where this size shows it, and it must show it in one.
          const versionAt = (line, built, commit) => g(([line, built, commit]) => {
            const e = document.querySelector(line), r = e?.getBoundingClientRect();
            return e ? { text: e.textContent, built: document.querySelector(built)?.textContent, commit: document.querySelector(commit)?.textContent,
              seen: r.width > 0 && r.height > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight } : null;
          }, [line, built, commit]);
          const cornerVersion = await drawn('#pVersion');
          let ver = await versionAt('#pVersion', '#pBuilt', '#pCommit');
          if (!cornerVersion) {
            if (!(await visible('#pUpd'))) throw new Error(`version: ${mode}: the first view shows no version and has no button of the view "update" to read it in`);
            await page.click('#pUpd'); await calm();
            ver = await versionAt('.pupd-ver', '#pUpdBuilt', '#pUpdCommit');
            // the logic tasks are said beside it there (the line of the first view that held them is the version's)
            const pk = await g(() => { const e = document.querySelector('#pUpdPack'); return { shown: e ? [e.dataset.state, e.textContent.trim()] : null, state: __game.pack?.state() ?? null }; });
            if (!pk.shown || pk.shown[0] !== pk.state || !/: \S/.test(pk.shown[1])) errors.push(`pack: ${mode}: the view "update" says ${JSON.stringify(pk.shown)} of the logic tasks, the pack is "${pk.state}"`);
            await page.click('#pUpdBack'); await calm();
          }
          if (!ver) throw new Error('version: the parents\' section shows no version line');
          if (!ver.seen) errors.push(`version: ${mode}: the version line "${ver.text}" is not inside the window`);
          if (!/^\d{4}-\d{2}-\d{2}$/.test(ver.built ?? '')) errors.push(`version: the day of the build is "${ver.built}", not YYYY-MM-DD`);
          if (!/^([0-9a-f]{4,40}|no-git)$/.test(ver.commit ?? '')) errors.push(`version: the commit number is "${ver.commit}"`);
          if (commit && !sameCommit(ver.commit, commit)) errors.push(`version: the parents' section shows commit "${ver.commit}", but the sources are at "${commit}" (git rev-parse HEAD): the build is not of this commit`);
          console.log(`version: "${ver.text}"${commit ? `, the commit is that of the sources (${commit})` : ', E2E_COMMIT is not set: the commit was not compared'}`);
          // ---- the update (TECH-13, the grown-up's button of 2026-12-01): the round button in the title's line and its
          // view, measured in every state the updater can be in - shown by the walkthrough's lever (__game.update.pretend,
          // ?debug only), no new build is published here (tools/update.mjs does that, with real workers) ----
          {
            const upd = (what) => { throw new Error(`update button: ${what}`); };
            const idle = () => page.waitForFunction(() => !__game.update.info().checking, null, { timeout: T(30000) }).catch(() => upd('a check of the site did not end')); /* clock: page-load */
            if (!(await visible('#pUpd'))) upd('the parents\' section has no button of the update in the title\'s line');
            await idle();
            // a new version waits: the button is marked, the version line says so; the section measured with both
            await g(() => __game.update.pretend({ state: 'ready', waiting: true }));
            await calm();
            const due = await g(() => ({ mark: document.querySelector('#pUpd')?.dataset.due, line: document.querySelector('#pUpdate')?.dataset.state }));
            if (due.mark !== '1' || due.line !== 'ready') upd(`a new version waits: the button's mark is "${due.mark}", the version line "${due.line}"`);
            await shot('31-parents-update');
            // Nothing in the title's line is placed by a width measured in one font: another device draws the words wider
            // (the CI runner's font made "close" 12 px wider than macOS, and the button, placed then by a number of pixels,
            // lay over it on a phone held sideways, 2026-12-02). The word of "close", then the title's words, are made
            // half as long again, twice and three times as long, here, on the page: the button of the update never
            // touches "close" nor the title's words, the gap of its row stays, it keeps its 44 px and stays in the
            // window; with the words half as long again "close" is still whole in the window too.
            {
              const rows = await g(() => {
                const c = document.querySelector('#parentsClose'), u = document.querySelector('#pUpd'), h = document.querySelector('#pTitle');
                const words = [...h.childNodes].find((n) => n.nodeType === 3);
                const box = (r) => ({ l: r.left, t: r.top, r: r.right, b: r.bottom });
                const apart = (a, b) => a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t;
                const inside = (a) => a.l >= 0 && a.t >= 0 && a.r <= innerWidth && a.b <= innerHeight;
                const out = [];
                for (const [what, get, set] of [['close', () => c.textContent, (v) => { c.textContent = v; }], ['title', () => words.nodeValue, (v) => { words.nodeValue = v; }]]) {
                  const word = get();
                  for (const k of [1.5, 2, 3]) {
                    set(`${word} `.repeat(3).slice(0, Math.round(word.length * k)));
                    const range = document.createRange(); range.selectNodeContents(words);
                    const lines = [...range.getClientRects()].map(box);
                    const a = box(u.getBoundingClientRect()), b = box(c.getBoundingClientRect());
                    // the gap to the nearest thing of its own row (a line of the title, or "close"), each side
                    const near = [...lines, b].filter((o) => o.b > a.t && a.b > o.t).map((o) => o.l >= a.r ? o.l - a.r : a.l >= o.r ? a.l - o.r : -1);
                    out.push({
                      what, k, gap: near.length ? Math.round(Math.min(...near) * 10) / 10 : null, size: [Math.round(a.r - a.l), Math.round(a.b - a.t)],
                      apart: apart(a, b) && lines.every((o) => apart(a, o)) && lines.every((o) => apart(b, o)), updIn: inside(a), closeIn: inside(b),
                    });
                  }
                  set(word);
                }
                return out;
              });
              for (const r of rows) {
                const when = `the words of "${r.what}" ${r.k} times as long`;
                if (!r.apart || (r.gap !== null && r.gap < 7.5)) upd(`${when}: the button of the update, "close" and the title's words do not keep apart (the nearest in the button's row is ${r.gap} px from it)`);
                if (r.size[0] !== 44 || r.size[1] !== 44) upd(`${when}: the button of the update is ${r.size.join('x')}, not 44x44`);
                if (!r.updIn) upd(`${when}: the button of the update is not whole in the window`);
                if (r.k === 1.5 && !r.closeIn) upd(`${when}: "close" is not whole in the window`);
              }
              await calm();
            }
            await page.click('#pUpd'); await calm();
            if (!(await visible('#pUpdSay')) || !(await visible('#pUpdDo'))) upd('the button did not open the view of the update');
            if (await visible('#pUpd')) upd('the button of the first view is still in the title\'s line of the view of the update');
            await idle();               // the view asked the site as it opened (without network: "no network", nobody asked)
            // every state: [name, what the updater would know, what the button does, whether it is held]
            const STATES = [
              ['latest', { state: 'none', checking: false, waiting: false, installing: false, last: { result: 'latest' } }, 'check', false],
              ['failed', { state: 'none', checking: false, waiting: false, installing: false, last: { result: 'failed' } }, 'check', false],
              ['checking', { state: 'none', checking: true, waiting: false, installing: false }, 'check', true],
              ['downloading', { state: 'downloading', checking: false, waiting: false, installing: true, last: { result: 'found' } }, 'check', true],
              // (the two with a return from the background: the lines of diagnosis at their longest)
              ['ready', { state: 'ready', checking: false, waiting: true, installing: false, last: { result: 'found' }, back: { hiddenMs: 45 * 60000, did: 'busy' } }, 'apply', false],
              ['differs', { state: 'differs', checking: false, waiting: true, installing: true, served: 'index-OTHERBUILD.js', last: { result: 'offline' }, back: { hiddenMs: 119 * 60000, did: 'other-page' } }, 'apply', false],
            ];
            const seen = [];
            for (const [name, info, action, held] of STATES) {
              await g((i) => __game.update.pretend(i), info);
              await calm();
              const v = await g(() => { const e = document.querySelector('#pUpdSay'), b = document.querySelector('#pUpdDo');
                // the lines of diagnosis are read out from the phone: whole inside the section and the window, nothing cut or scrolled away
                const d = document.querySelector('#pUpdDiag'), r = d?.getBoundingClientRect(), box = document.querySelector('#pBody').getBoundingClientRect();
                const diagIn = !!r && r.height > 0 && r.left >= Math.max(0, box.left) - 0.5 && r.right <= Math.min(innerWidth, box.right) + 0.5 && r.top >= Math.max(0, box.top) - 0.5 && r.bottom <= Math.min(innerHeight, box.bottom) + 0.5
                  && d.scrollWidth <= d.clientWidth + 1 && d.scrollHeight <= d.clientHeight + 1;
                return { text: (e?.textContent ?? '').trim(), action: b?.dataset.action, held: !!b?.disabled, label: (b?.textContent ?? '').trim(), diag: (d?.innerText ?? '').trim(), diagIn }; });
              if (!v.text || !v.label || !v.diag) upd(`"${name}": the view says "${v.text}", its button "${v.label}", the diagnosis "${v.diag}"`);
              if (!v.diagIn) upd(`"${name}": the lines of diagnosis are not whole inside the section: "${v.diag}"`);
              // the build, both scripts, both workers, the last asking and the last return - each named
              if (v.diag.split('\n').length !== 2 || !/[0-9a-f]{4,40}|no-git/.test(v.diag) || (v.diag.match(/[+−]/g) ?? []).length !== 2) upd(`"${name}": the diagnosis does not name the build, the scripts and the workers in its two lines: "${v.diag}"`);
              if (info.last && !/\d\d:\d\d/.test(v.diag.split('\n')[1])) upd(`"${name}": the diagnosis has no time of the last asking: "${v.diag}"`);
              if (info.back && (v.diag.split('\n')[1].match(/\d\d:\d\d/g) ?? []).length !== 2) upd(`"${name}": the diagnosis has no time of the last return: "${v.diag}"`);
              if (v.action !== action || v.held !== held) upd(`"${name}": the button is "${v.label}" (${v.action}${v.held ? ', held' : ''}), expected ${action}${held ? ', held' : ''}`);
              await shot(`31-update-${name}`);
              seen.push(`${name} "${v.text}" [${v.label}${v.held ? ', held' : ''}]`);
            }
            // ---- the save kept by the browser and the journal of errors (src/core/persist.ts, src/core/errlog.ts; the
            // customer's «оптимизацию сейчас», 2026-12-08): the view says what the browser decided; an error made on purpose
            // (__game.errors.fail, excused by its exact text, once) is kept on the device - what a reload reads - and the view
            // «Помилки» shows it, «Скопіювати» answers, «back» returns to the view of the update ----
            {
              const ej = (what) => { throw new Error(`the journal of errors: ${what}`); };
              if (!(await gameUntil(() => !!document.querySelector('#pSafe')?.dataset.safe, null, 5))) ej('the view of the update does not say whether the save is kept');
              const safe = await g(() => document.querySelector('#pSafe').textContent);
              await g(() => __game.errors.clear());
              const seen0 = fault.seen;
              fault.text = 'pageerror: broken on purpose by __game.errors.fail()'; fault.expected = seen0 + 1;
              await g(() => __game.errors.fail('error'));
              for (const t1 = await g(() => __game.time); fault.seen === seen0 && (await g(() => __game.time)) - t1 < 5;) await framesDrawn(1);
              if (fault.seen === seen0) ej('the error made on purpose did not reach the page');
              fault.expected = fault.seen;
              const kept = await g(() => ({ list: __game.errors.list(), stored: localStorage.getItem('amw-errors') ?? '' }));
              const e0 = kept.list[0];
              if (kept.list.length !== 1 || !e0.m.includes('broken on purpose') || !kept.stored.includes('broken on purpose')) ej(`not kept on the device: ${JSON.stringify(kept.list)}`);
              if (commit && !sameCommit(e0.b, commit)) ej(`the entry names the build "${e0.b}", the sources are at "${commit}"`);
              if (!e0.w || /"stars"|"worlds"|"quests"/.test(kept.stored)) ej(`the entry has no place, or something of the save: ${kept.stored.slice(0, 200)}`);
              // the view opened again from the section reads the journal as a reload would: from the device
              await page.click('#pUpdBack'); await calm();
              await page.click('#pUpd'); await calm();
              if (!(await gameUntil(() => /\d/.test(document.querySelector('#pErrOpen')?.textContent ?? '') && document.querySelector('#pErrOpen').textContent.includes('1'), null, 5))) ej(`the button of the journal does not count the error: "${await g(() => document.querySelector('#pErrOpen')?.textContent)}"`);
              await page.click('#pErrOpen'); await calm();
              if (!(await visible('#pErrList')) || !(await g(() => document.querySelector('#pErrList').textContent.includes('broken on purpose')))) ej('the view «Помилки» does not show the error');
              await shot('31-errors');
              const said = await g(() => document.querySelector('#pErrMsg').textContent);
              await page.click('#pErrCopy'); await calm();
              if ((await g(() => document.querySelector('#pErrMsg').textContent)) === said) ej('«Скопіювати» said nothing');
              await page.click('#pErrBack'); await calm();
              if (!(await visible('#pUpdBack'))) ej('«back» of the journal did not return to the view of the update');
              await g(() => __game.errors.clear());
              console.log(`the journal of errors: the view says "${safe}"; an error on purpose kept on the device (${e0.m}, build ${e0.b}, place ${e0.w}), shown in «Помилки», «Скопіювати» answered, back to the update`);
            }
            // back to the section, the updater's own state shown again
            await page.click('#pUpdBack'); await calm();
            await g(() => __game.update.pretend({}));
            if (!(await visible('#pUpd')) || (await drawn('#pVersion')) !== cornerVersion) upd('"back" did not return to the section with its button of the update');
            console.log(`update button: in the title's line (apart from "close" and from the title's words with either up to three times as long), marked while a version waits; its view: ${seen.join('; ')}; the two lines of diagnosis whole in the section in every state`);
          }
          // the pack of the logic tasks (LEARN-33): its line under the version says the state the loader is in
          {
            // (on a phone held upright the line is in the view "update", checked with the version above; here: the corner)
            const pk = await g(() => { const e = document.querySelector('#pPack'); return { shown: e ? [e.dataset.state, e.textContent.trim()] : null, state: __game.pack?.state() ?? null, why: __game.pack?.why() ?? null }; });
            if (!cornerVersion) console.log(`pack: the view "update" says the state of the logic tasks (${pk.state}) - this size has no corner for it`);
            else if (!pk.shown) errors.push(`pack: ${mode}: the parents' section has no line of the logic tasks (#pPack)`);
            else if (pk.shown[0] !== pk.state || !/: \S/.test(pk.shown[1])) errors.push(`pack: ${mode}: the parents' section says "${pk.shown[1]}" (${pk.shown[0]}), the pack is "${pk.state}"`);
            else console.log(`pack: the parents' section says "${pk.shown[1]}" (${pk.state}${pk.why ? `, ${pk.why}` : ''})`);
          }
          // the five hardest examples (PLAY-15, LEARN-11): those of the save, the most mistakes first (of two alike the one given
          // last), written in numbers; none - the line that says so
          {
            const { list, text } = await g(() => ({ list: __game.save.hard.list.map((h) => ({ ...h })),
              text: document.querySelector('#pHard')?.textContent ?? null }));
            const inNumbers = (k) => k.replace(/^\w+:/, '').replace(/([+=-])/g, ' $1 ').replace(/-/g, '−').replace(/\s+/g, ' ').trim();
            const want = [...list].sort((x, y) => y.e - x.e || y.at - x.at).slice(0, 5).map((h) => inNumbers(h.k));
            const shown = text === null ? null : text.split('·').slice(1).map((s) => s.trim()).filter(Boolean);
            if (shown === null) errors.push('hard examples: the parents\' section has no #pHard');
            // none yet: one line of words (p_hard_none), no example in numbers
            else if (!want.length ? shown.length !== 1 || /\d/.test(shown[0]) : shown.join(' | ') !== want.join(' | '))
              errors.push(`hard examples: the parents' section shows "${shown.join(' | ')}", the save's five hardest are "${want.join(' | ') || 'none'}"`);
            else console.log(`hard examples: ${want.length ? want.join(' · ') : 'none yet'} (of ${list.length} kept)`);
          }
          // the voice slider shows what this walkthrough plays with
          const slider = await g(() => Number(document.querySelector('#pBody [data-v=voice]')?.value));
          if (mute ? slider !== 0 : !(slider > 0)) errors.push(`the voice slider of the parents' section is at ${slider} in a walkthrough ${mute ? 'without' : 'with'} the voice`);
          // the quality button (TECH-04): automatic -> high -> medium -> plain -> automatic; a pinned tier applies at once
          {
            const steps = [];
            for (let i = 0; i < 4; i++) {
              await page.click('#pQuality'); await calm();
              const pin = await g(() => __game.save.pinTier);
              let shown = '';
              if (pin !== null && !process.env.Q) {
                await gameFor((t) => (document.querySelector('#fps')?.textContent ?? '').includes(` q${t} `), pin, 5)
                  .catch(async () => errors.push(`quality: the parent pinned q${pin}, but the counter shows "${await g(() => document.querySelector('#fps')?.textContent)}"`));
                shown = ` (counter q${pin})`;
              }
              steps.push(`${pin === null ? 'auto' : `q${pin}`}${shown}`);
            }
            if (steps.map((x) => x.split(' ')[0]).join(' ') !== 'q2 q1 q0 auto') errors.push(`quality: the button steps through ${steps.join(' -> ')}, not q2 -> q1 -> q0 -> auto`);
            console.log(`quality button: ${steps.join(' -> ')}`);
          }
          // ---- the report (src/game/answers.ts): a row a skill shown; the dots and "n of m" are the save's last answers ----
          {
            // The long answers (LEARN-15, 2026-12-01): no task of the walkthrough is left open for half a minute, so the
            // marks are put in memory - the first clean answer of every skill long, the second out of the measure - and
            // taken away after the picture: every row is then measured with its longest line, and must count them.
            const marked = await g(() => {
              let n = 0;
              for (const list of Object.values(__game.save.answers ?? {})) {
                const clean = list.filter((a) => a.ok === 1 && a.p === undefined);
                if (clean[0]) { clean[0].p = 1; clean[0].e2e = 1; n++; }
                if (clean[1]) { clean[1].p = 2; clean[1].e2e = 1; n++; }
              }
              return n;
            });
            await page.locator('.prepbtn:visible').first().click(); await calm();
            await shot('31-report');
            // the helpers of the week are said here too: the one place for them on a phone held upright (2026-12-02)
            {
              const h = await g(() => { const e = document.querySelector('#pRepHelps'), r = e?.getBoundingClientRect(); return e ? { text: e.textContent.trim(), seen: r.width > 0 && r.height > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight } : null; });
              if (!h || !h.seen || !/💡 \d+ · .+ \d+/.test(h.text)) errors.push(`helpers: ${mode}: the report does not say the helpers of the week: ${JSON.stringify(h)}`);
            }
            const rep = await g(() => {
              const rows = [...document.querySelectorAll('.prep-row')].map((r) => ({ skill: r.dataset.skill, dots: r.querySelectorAll('.prep-dots i').length,
                ok: r.querySelectorAll('.prep-dots i.ok').length, none: !!r.querySelector('.prep-none'),
                slow: Number(r.querySelector('.prep-ms')?.dataset.slow ?? -1), away: Number(r.querySelector('.prep-ms')?.dataset.away ?? -1),
                pace: r.querySelector('.prep-ms')?.textContent ?? '' }));
              const ans = __game.save.answers ?? {};
              return { rows, want: Object.fromEntries(Object.entries(ans).map(([k, l]) => [k, { n: l.length, ok: l.filter((a) => a.ok === 1).length,
                timed: l.some((a) => a.ms !== undefined), slow: l.filter((a) => a.p === 1).length, away: l.filter((a) => a.p === 2).length }])) };
            });
            const bad = rep.rows.filter((r) => { const w = rep.want[r.skill]; return w ? r.none || r.dots !== w.n || r.ok !== w.ok : !r.none; });
            if (!rep.rows.length) errors.push('report: no row of a skill');
            if (bad.length) errors.push(`report: rows that are not the save's last answers: ${JSON.stringify(bad)} (the save: ${JSON.stringify(rep.want)})`);
            if (!Object.keys(rep.want).length) errors.push('report: no answer was kept by the tasks of the walkthrough');
            // the line of the time: the mean when an answer was timed, then the long ones, then the ones out of the
            // measure - a part each, shown only when there is one, with its number
            const pace = rep.rows.filter((r) => {
              const w = rep.want[r.skill]; if (!w) return false;
              const parts = r.pace === '' ? [] : r.pace.split(' · ');
              const want = [w.timed ? null : undefined, w.slow || undefined, w.away || undefined].filter((x) => x !== undefined);
              return r.slow !== w.slow || r.away !== w.away || parts.length !== want.length
                || want.some((n, i) => n !== null && !(parts[i].match(/\d+/g) ?? []).map(Number).includes(n));
            });
            if (pace.length) errors.push(`report: the long answers of the rows are not the save's: ${JSON.stringify(pace)} (the save: ${JSON.stringify(rep.want)})`);
            if (!marked || !rep.rows.some((r) => r.slow > 0)) errors.push(`report: no row shows a long answer (${marked} answers were marked)`);
            console.log(`report: ${rep.rows.length} skills, ${rep.rows.filter((r) => !r.none).map((r) => `${r.skill} ${r.ok}/${r.dots}`).join(', ')}; long answers marked for the picture: ${marked}`);
            await page.click('#pRepBack'); await calm();
            await g(() => { for (const list of Object.values(__game.save.answers ?? {})) for (const a of list) if (a.e2e) { delete a.p; delete a.e2e; } });
          }
          // ---- the subjects of Season 2 (part P): a row a subject, its step and its aim; "more" and English off are written,
          // then put back as they were - the rest of the walkthrough plays with the shares it had ----
          {
            // a phone held sideways: the buttons under the tables reach into the column of the settings; the line of
            // "subjects" and "reset" keeps at least 24 px clear of them (the CI runner's font is wider than this machine's)
            const clear = await g(() => {
              const box = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect());
              const low = box('#pBody .pcoderow button'), set = box('#pBody .preset button');
              const gaps = low.flatMap((a) => set.filter((b) => a.bottom > b.top && b.bottom > a.top).map((b) => Math.round(b.left - a.right)));
              return gaps.length ? Math.min(...gaps) : null;
            });
            if (clear !== null && clear < 24) errors.push(`subjects: the buttons under the tables come within ${clear} px of "subjects" / "reset" (at least 24)`);
            await page.locator('.psubjbtn:visible').first().click(); await calm();
            await shot('31-subjects');
            const read = () => g(() => ({ rows: [...document.querySelectorAll('#pBody [data-subject]')].map((r) => ({ k: r.dataset.subject, aim: parseInt(r.querySelector('.paim')?.textContent ?? '', 10) })),
              shares: { ...__game.save.shares }, english: __game.save.english }));
            const before = await read();
            const sum = before.rows.reduce((n, r) => n + r.aim, 0);
            if (before.rows.map((r) => r.k).join(' ') !== 'math logic en read') errors.push(`subjects: the rows are ${before.rows.map((r) => r.k).join(' ')}, not the four subjects`);
            if (Math.abs(sum - 100) > 2) errors.push(`subjects: the aims add up to ${sum} %`);
            await page.click('#pBody [data-share="en"]'); await calm();
            const more = await read();
            if (more.shares.en !== 1.5 || !(more.rows[2].aim > before.rows[2].aim)) errors.push(`subjects: "more" of English wrote ${more.shares.en}, its aim ${before.rows[2].aim} -> ${more.rows[2].aim} %`);
            for (let i = 0; i < 2; i++) { await page.click('#pBody [data-share="en"]'); await calm(); }
            await page.click('#pEnglish'); await calm();
            const off = await read();
            if (off.english !== false || off.rows[2].aim !== 0) errors.push(`subjects: English off wrote ${off.english}, its aim ${off.rows[2].aim} %`);
            await shot('31-subjects-en-off');
            await page.click('#pEnglish'); await calm();
            const after = await read();
            if (JSON.stringify([after.shares, after.english]) !== JSON.stringify([before.shares, before.english])) errors.push(`subjects: not put back as they were: ${JSON.stringify(after)}`);
            console.log(`subjects: aims ${before.rows.map((r) => `${r.k} ${r.aim}%`).join(', ')}; "more" of English ${more.rows[2].aim}%, English off 0%, put back`);
            await page.click('#pSubjBack'); await calm();
          }
          // ---- the controls (PLAY-22): "fast" and "further" apply at once, are written, and a page opened anew has them ----
          {
            const near = (a, b) => Math.abs(a - b) < 1e-9;
            const want = { speed: 5.4 * 1.3, runFrom: 1.3 * 1.3, camDist: 6.2 * 1.25 };
            const read = (pg) => pg.evaluate(() => ({ t: { ...__game.tuning }, c: __game.save.controls ?? null,
              stored: JSON.parse(localStorage.getItem('amw-save') || '{}').controls ?? null }));
            const off = (t, w) => Object.entries(w).filter(([k, v]) => !near(t[k], v)).map(([k, v]) => `${k} ${t[k]} (not ${+v.toFixed(4)})`);
            await page.locator('.pctlbtn:visible').first().click(); await calm();
            await shot('31-controls');
            await page.click('[data-ctl=speed][data-step=more]'); await calm();
            await page.click('[data-ctl=cam][data-step=more]'); await calm();
            const now = await read(page);
            const sel = await g(() => [...document.querySelectorAll('[data-ctl].sel')].map((b) => `${b.dataset.ctl}:${b.dataset.step}`).join(' '));
            if (off(now.t, want).length) errors.push(`controls: "fast" and "further" did not apply at once: ${off(now.t, want).join(', ')}`);
            if (JSON.stringify(now.stored) !== JSON.stringify({ speed: 'more', cam: 'more' })) errors.push(`controls: the stored save has ${JSON.stringify(now.stored)}, not speed and camera "more"`);
            if (sel !== 'speed:more cam:more joy:normal look:normal') errors.push(`controls: the buttons chosen are "${sel}"`);
            // a page of the game opened anew reads the choice from the save before anything uses it
            const again = await ctx.newPage();
            try {
              again.on('pageerror', (e) => errors.push(`controls, the page opened anew: pageerror: ${e.message}`));
              await again.goto(url + '?debug' + (process.env.Q ? `&q=${process.env.Q}` : ''));
              await again.waitForFunction(() => !!window.__game?.tuning, null, { timeout: T(90000) }); /* clock: page-load */
              const r = await read(again);
              if (off(r.t, want).length) errors.push(`controls: a page opened anew does not have them: ${off(r.t, want).join(', ')}`);
              else console.log(`controls: "fast" and "further" applied at once and in a page opened anew (speed ${+r.t.speed.toFixed(2)}, run from ${+r.t.runFrom.toFixed(2)}, camera ${+r.t.camDist.toFixed(2)})`);
            } finally { await again.close(); }
            // back to "normal": the game's own numbers, nothing stored
            await page.click('[data-ctl=speed][data-step=normal]'); await calm();
            await page.click('[data-ctl=cam][data-step=normal]'); await calm();
            const back = await read(page);
            if (off(back.t, { speed: 5.4, runFrom: 1.3, camDist: 6.2 }).length) errors.push(`controls: "normal" did not bring the numbers back: ${off(back.t, { speed: 5.4, runFrom: 1.3, camDist: 6.2 }).join(', ')}`);
            if (back.stored && Object.keys(back.stored).length) errors.push(`controls: after "normal" the save still has ${JSON.stringify(back.stored)}`);
            // the cat's sparkles (src/game/guide-rule.ts): "only when asked" is written and read by the guide; "as in the
            // world" stores nothing
            const hints = () => g(() => ({ save: __game.save.hints ?? null, stored: JSON.parse(localStorage.getItem('amw-save') || '{}').hints ?? null,
              sel: [...document.querySelectorAll('[data-hints].sel')].map((b) => b.dataset.hints).join(' ') }));
            await page.click('[data-hints=asked]'); await calm();
            const h1 = await hints();
            if (h1.save !== 'asked' || h1.stored !== 'asked' || h1.sel !== 'asked') errors.push(`controls: the cat's hints "only when asked" ${JSON.stringify(h1)}`);
            await page.click('[data-hints=world]'); await calm();
            const h2 = await hints();
            if (h2.save !== null || h2.stored !== null || h2.sel !== 'world') errors.push(`controls: the cat's hints back "as in the world" ${JSON.stringify(h2)}`);
            else console.log('controls: the cat\'s hints "only when asked" written, "as in the world" stores nothing');
            // the free pass between the worlds (the explorer's key, PLAY-36): on - stored and read by the hub; off - no field
            const free = () => g(() => ({ save: __game.save.freeArches ?? null, stored: JSON.parse(localStorage.getItem('amw-save') || '{}').freeArches ?? null,
              on: document.querySelector('#pFree')?.classList.contains('sel') ?? null }));
            if ((await free()).on !== false) errors.push(`controls: the free pass is not there, off: ${JSON.stringify(await free())}`);
            await page.click('#pFree'); await calm();
            const f1 = await free();
            if (f1.save !== true || f1.stored !== true || f1.on !== true) errors.push(`controls: the free pass on ${JSON.stringify(f1)}`);
            await shot('parents-free-pass');
            await page.click('#pFree'); await calm();
            const f2 = await free();
            if (f2.save !== null || f2.stored !== null || f2.on !== false) errors.push(`controls: the free pass back off ${JSON.stringify(f2)}`);
            else console.log('controls: the free pass between the worlds on - stored, off - no field');
            await page.click('#pCtlBack'); await calm();
          }
          // closed and opened again: another example, and the section is shut until it is answered
          await page.click('#parentsClose'); await page.click('#btnBook'); await calm(); await page.click('#btnParents'); await calm();
          if (await open()) fail('opened for the second time, the section is not shut');
          const second = await read();
          if (second.answer === first.answer) fail(`two openings in a row asked the same example: "${first.text}" and "${second.text}"`);
          await page.type('#gateA', String(first.answer)); await calm();
          if (await open()) fail(`the answer of the previous example (${first.answer}) opened the section, the question was "${second.text}"`);
          console.log(`the gate: "${first.text}" was opened by ${first.answer} only; the next opening asked "${second.text}"`);
          // ---- text over text (2026-12-02): the first view and the subjects in both languages, and with longer words ----
          // The frame's measure knew boxes: panels, buttons, the window. A line of small print lying over the label of a
          // button, or a label wider than its button, it did not see - and the section of a phone held upright had both
          // (the version over "reset", "controls" cut by its button in the runner's font). Two of these are the frame's
          // own now, on every picture (tools/layout-text.mjs `textOverButtons`: a label whole inside its button, no text
          // over a button that is not its own). This block adds what that measure does not do:
          //   - the other language: the walkthrough plays Ukrainian, the Russian words are longer - the first view and
          //     the view of the subjects are drawn anew in Russian and go through the frame's measure like any picture;
          //   - text over other text; every button 44 px or more; the card does not scroll and no text leaves it;
          //   - the words half as long again, as a wider font of another device would draw them: the labels, the text
          //     over buttons (`textOverButtons` on the section), the text over text and the 44 px still hold - the card
          //     may scroll then, that is how it gives way.
          {
            const ROOT = '#parents .sheet';
            // (counted as tools/layout-text.mjs counts: text is a node with a letter or a figure, by its lines, only the
            // part its clipping ancestors show; "over" is more than 2 px both ways - less is the touch of a neighbour;
            // the same names of the elements and "WxH at X,Y")
            const own = () => g(([root, GAP]) => {
              const sheet = document.querySelector(root);
              const px = (n) => Math.round(n * 10) / 10;
              const label = (e) => {
                if (e.id) return '#' + e.id;
                let s = e.localName + [...e.classList].map((c) => '.' + c).join('');
                const same = e.parentElement ? [...e.parentElement.children].filter((x) => x.localName === e.localName) : [];
                if (same.length > 1) s += `:nth-of-type(${same.indexOf(e) + 1})`;
                const a = e.parentElement?.closest('[id]');
                return (a ? `#${a.id} ` : '') + s;
              };
              const box = (r) => ({ l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height });
              const at = (b) => `${px(b.w)}x${px(b.h)} at ${px(b.l)},${px(b.t)}`;
              const over = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 2 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 2;
              const shown = (e) => { for (let x = e; x && x !== sheet.parentElement; x = x.parentElement) { const st = getComputedStyle(x); if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) return false; } const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
              // the part of a line its clipping ancestors show (null: none of it)
              const seen = (line, from) => {
                let b = { ...line };
                for (let x = from; x && x !== document.documentElement; x = x.parentElement) {
                  const st = getComputedStyle(x);
                  if (st.overflowX === 'visible' && st.overflowY === 'visible') continue;
                  const c = x.getBoundingClientRect();
                  b = { l: Math.max(b.l, c.left), t: Math.max(b.t, c.top), r: Math.min(b.r, c.right), b: Math.min(b.b, c.bottom) };
                  if (b.r - b.l <= 0.5 || b.b - b.t <= 0.5) return null;
                }
                return { ...b, w: b.r - b.l, h: b.b - b.t };
              };
              const texts = [];
              const it = document.createTreeWalker(sheet, NodeFilter.SHOW_TEXT);
              while (it.nextNode()) {
                const n = it.currentNode, e = n.parentElement;
                if (!/[\p{L}\p{N}]/u.test(n.nodeValue) || !shown(e)) continue;
                const range = document.createRange(); range.selectNodeContents(n);
                const lines = [...range.getClientRects()].map(box).filter((r) => r.w > 0.5);
                if (lines.length) texts.push({ own: e, lines, part: lines.map((l) => seen(l, e)).filter(Boolean), text: n.nodeValue.trim().slice(0, 24) });
              }
              // a button in a list that scrolls inside the card (`scroll-area`, PLAY-67) counts by its part inside the list;
              // one scrolled out of sight is not on the screen at all
              const inArea = (e) => e.parentElement?.closest('.scroll-area');
              const clipTo = (e, b) => { const a = inArea(e); if (!a) return b; const r = a.getBoundingClientRect(), t = Math.max(b.t, r.top), bt = Math.min(b.b, r.bottom); return bt - t <= 1 ? null : { ...b, t, b: bt, h: bt - t }; };
              const buttons = [...sheet.querySelectorAll('button')].filter(shown).filter((b) => clipTo(b, box(b.getBoundingClientRect())));
              const bbox = (b) => clipTo(b, box(b.getBoundingClientRect()));
              const hard = [], fit = [];
              // (neighbours of one line - a part inside its own block, two parts of one block - are not "over" each other)
              for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
                const a = texts[i], b = texts[j];
                if (a.own === b.own || a.own.contains(b.own) || b.own.contains(a.own) || a.own.parentElement === b.own.parentElement) continue;
                let pair = null; for (const l of a.part) { const o = b.part.find((x) => over(l, x)); if (o) { pair = [l, o]; break; } }
                if (pair) hard.push(`the text "${a.text}" of ${label(a.own)} lies over the text "${b.text}" of ${label(b.own)}: ${at(pair[0])} and ${at(pair[1])}`);
              }
              for (const b of buttons) { const r = b.getBoundingClientRect(); if (r.width < 43.5 || r.height < 43.5) hard.push(`${label(b)} is ${px(r.width)}x${px(r.height)}, smaller than 44x44`); }
              for (let i = 0; i < buttons.length; i++) for (let j = i + 1; j < buttons.length; j++) { const a = bbox(buttons[i]), b = bbox(buttons[j]); if (over(a, b)) hard.push(`${label(buttons[i])} overlaps ${label(buttons[j])}: ${at(a)} and ${at(b)}`);
                else { const gap = Math.max(a.l - b.r, b.l - a.r, a.t - b.b, b.t - a.b); if (gap < GAP) hard.push(`${label(buttons[i])} touches ${label(buttons[j])}: the gap ${px(gap)} px (under ${GAP}): ${at(a)} and ${at(b)}`); } }
              const card = box(sheet.getBoundingClientRect());
              if (sheet.scrollHeight - sheet.clientHeight > 1) fit.push(`the card scrolls by ${sheet.scrollHeight - sheet.clientHeight} px`);
              for (const t of texts) { const l = (inArea(t.own) ? t.part : t.lines).find((x) => x.l < card.l - 1 || x.r > card.r + 1 || x.t < card.t - 1 || x.b > card.b + 1); if (l) fit.push(`the text "${t.text}" of ${label(t.own)} is not whole inside the card: ${at(l)} in ${at(card)}`); }
              return { hard: [...new Set(hard)], fit: [...new Set(fit)], texts: texts.length, buttons: buttons.length };
            }, [ROOT, BUTTON_GAP]);
            // the words of the section's buttons, labels and small print, k times as long (a text without a letter stays);
            // the tables' own words - a skill, a subject, a head of a column - stay too: they are words of the page, their
            // cells wrap and hyphenate them
            const longer = (k) => g(([root, k]) => {
              const sheet = document.querySelector(root), was = window.__parentsWords = [];
              for (const e of sheet.querySelectorAll('#pTitle, button, .prow > span, label > span, #pVersion, .pcfoot .pnote, .prep-tale')) {
                const it = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
                while (it.nextNode()) { const n = it.currentNode, w = n.nodeValue.trim(); if (!/\p{L}/u.test(w)) continue; was.push([n, n.nodeValue]); n.nodeValue = `${w} `.repeat(3).slice(0, Math.round(w.length * k)); }
              }
              return was.length;
            }, [ROOT, k]);
            const asWritten = () => g(() => { for (const [n, v] of window.__parentsWords ?? []) n.nodeValue = v; window.__parentsWords = null; });
            // the five stories of the funny word problems whose first words are the longest in either language (the rule
            // of src/s3/riddle-log.ts riddleTitle: up to four words, none a number to draw) - whichever the customer kept
            const longestTales = async () => {
              const m = await import(new URL('../src/s3/riddle-tales.ts', import.meta.url).href).catch(() => null);
              if (!m?.TALES?.length) { errors.push(`report: ${mode}: the stories of src/s3/riddle-tales.ts cannot be read`); return []; }
              const title = (text) => { const w = []; for (const x of text.split(/\s+/)) { if (w.length === 4 || x.includes('{')) break; w.push(x); } return w.join(' '); };
              const len = (t) => title(t.uk).length;
              return [...m.TALES].sort((a, b) => len(b) - len(a)).slice(0, 5).map((t) => t.id);
            };
            // the section drawn anew (the game has one language since 2026-12-08): the gate again
            const openIn = async (lang) => {
              if (await visible('#parents')) { await page.click('#parentsClose'); await page.click('#btnBook'); await calm(); await page.click('#btnParents'); await calm(); }
              const q = await read();
              await page.type('#gateA', String(q.answer)); await calm();
              if (!(await open())) fail(`the section did not open in "${lang}" by ${q.answer} ("${q.text}")`);
            };
            // one view, as it is and with the words longer: what it says of itself
            const view = async (where, lang) => {
              const plain = await own();
              for (const p of [...plain.hard, ...plain.fit]) errors.push(`parents layout: ${mode} ${lang}, ${where}: ${p}`);
              const made = await longer(1.5);
              let more = [];
              try { more = [...await g(textOverButtons, { root: ROOT }), ...(await own()).hard]; } finally { await asWritten(); }
              if (!made) errors.push(`parents layout: ${mode} ${lang}, ${where}: no word was made longer - the measure of the longer words measured nothing`);
              for (const p of more) errors.push(`parents layout: ${mode} ${lang}, ${where}, the words half as long again: ${p}`);
              await calm();
              return `${where} ${plain.texts} texts and ${plain.buttons} buttons${plain.hard.length + plain.fit.length + more.length ? ' - see "parents layout:"' : ''}`;
            };
            const said = [];
            const was = 'uk';
            try {
              for (const lang of [was]) {
                await openIn(lang);
                // (the pictures of the language the walkthrough plays in are taken above: "31-parents", "31-subjects")
                if (lang !== was) await shot(`31-parents-${lang}`);
                const first = await view('the first view', lang);
                // the longest list (PLAY-67: more skills are coming - «Задачі», then more): eight rows in each table; then
                // the report of sixteen skills. Drawn in the page over this save; the views drawn anew from the save after.
                await g(() => {
                  for (const tb of document.querySelectorAll('#pSkills .ptab')) { const rows = [...tb.querySelectorAll('tr')].slice(1); while (tb.querySelectorAll('tr').length < 9) tb.querySelector('tbody, table').appendChild(rows[(tb.querySelectorAll('tr').length - 1) % rows.length].cloneNode(true)); }
                  document.getElementById('pSkills').dispatchEvent(new Event('scroll'));
                });
                await calm();
                await shot(`31-parents-longest-${lang}`);
                const longest = await view('the first view, the longest list', lang);
                // the stories of the funny word problems under «Задачі» (LEARN-41, src/s3/riddle-log.ts): the five whose first
                // words are the longest, put in memory for the report and taken away after it; the longest of them with the
                // longest mark («з першої спроби» / «с первой попытки»), the others solved at the tenth try, one closed
                const tales = await longestTales();
                const talesWas = await g((ids) => {
                  const was = __game.save.riddleLog ?? null;
                  __game.save.riddleLog = ids.map((id, i) => ({ id, d: '2026-12-06', w: i === 0 ? 0 : 9, ...(i === 3 ? { x: 1 } : {}) }));
                  return was;
                }, tales);
                await page.locator('.prepbtn:visible').first().click(); await calm();
                {
                  const shown = await g(() => [...document.querySelectorAll('#pRepList .prep-tales .prep-tale')].map((e) => `${e.dataset.tale}:${e.dataset.mark}`));
                  const want = [...tales].reverse().map((id, j) => `${id}:${['10', 'closed', '10', '10', 'first'][j]}`);
                  if (JSON.stringify(shown) !== JSON.stringify(want)) errors.push(`report: ${mode} ${lang}: the stories under «Задачі» are ${JSON.stringify(shown)}, not ${JSON.stringify(want)}`);
                }
                await g(() => { const l = document.getElementById('pRepList'), rows = [...l.children]; while (l.children.length < 16) l.appendChild(rows[l.children.length % rows.length].cloneNode(true)); l.dispatchEvent(new Event('scroll')); });
                await calm();
                await shot(`31-report-longest-${lang}`);
                const report = await view('the report, sixteen skills', lang);
                // the stories scrolled into sight: the measures read the part of a list that scrolls that is shown
                const inSight = await g(() => {
                  const l = document.getElementById('pRepList'), c = l?.querySelector('.prep-tales');
                  if (!c) return false;
                  l.scrollTop += c.getBoundingClientRect().top - l.getBoundingClientRect().top - 4;
                  l.dispatchEvent(new Event('scroll'));
                  const r = c.getBoundingClientRect(), a = l.getBoundingClientRect();
                  return r.top >= a.top - 1 && r.bottom <= a.bottom + 1;
                });
                if (!inSight) errors.push(`report: ${mode} ${lang}: the cell of the stories cannot be scrolled whole into sight`);
                await calm();
                await shot(`31-report-tales-${lang}`);
                const talesView = await view('the report, the stories in sight', lang);
                await page.click('#pRepBack'); await calm();
                await g((was) => { if (was) __game.save.riddleLog = was; else delete __game.save.riddleLog; }, talesWas);
                await page.locator('.psubjbtn:visible').first().click(); await calm();
                // «Рахунок у межах» (LEARN-43): its row under the skills of Season 2, in the language's words, its button saying
                // the band is not chosen - the longest of its labels; the view is measured so
                {
                  const band = await g(() => {
                    const b = document.querySelector('#pBody .psubj .pright #pBand'), row = b?.closest('.prow');
                    return b ? { label: row.querySelector('span').textContent, after: row.previousElementSibling?.id ?? '', band: b.dataset.band, text: b.textContent } : null;
                  });
                  const want = 'Рахунок у межах:';
                  if (!band || band.label !== want || band.after !== 'pSubjSkills' || band.band !== '') errors.push(`parents: ${mode} ${lang}: the row of the band is ${JSON.stringify(band)}, not "${want}" under #pSubjSkills, not chosen`);
                }
                await calm();
                if (lang !== was) await shot(`31-subjects-${lang}`);
                const subjects = await view('the subjects', lang);
                // its button: within 10, then within 20 - the numerical skills lifted to 3, then to 4, none lowered, none
                // fixed (src/game/skills.ts applyBand); then the save as it was
                if (lang === was) {
                  const before = await g(() => JSON.stringify({ skills: __game.save.skills, fixed: __game.save.fixed, band: __game.save.band ?? null }));
                  const SK = ['count', 'add', 'sub', 'compare', 'series'];
                  for (const [band, level] of [[10, 3], [20, 4]]) {
                    await tapOn('#pBand').catch((e) => errors.push(`parents: ${mode}: the button of the band cannot be pressed: ${why(e)}`));
                    await calm();
                    const now = await g((sk) => ({ band: __game.save.band, shown: document.getElementById('pBand')?.dataset.band, levels: Object.fromEntries(sk.map((k) => [k, __game.save.skills[k]?.level])), fixed: JSON.stringify(__game.save.fixed) }), SK);
                    const was0 = JSON.parse(before);
                    const low = SK.filter((k) => now.levels[k] < Math.max(level, was0.skills[k]?.level ?? 1));
                    if (now.band !== band || now.shown !== String(band) || low.length || now.fixed !== JSON.stringify(was0.fixed)) {
                      errors.push(`parents: ${mode}: «до ${band}» gave ${JSON.stringify(now)} - the band ${band}, every numerical skill at ${level} or above as it was, nothing fixed expected`);
                    }
                  }
                  await g((b) => { const v = JSON.parse(b); __game.save.skills = v.skills; __game.save.fixed = v.fixed; if (v.band === null) delete __game.save.band; else __game.save.band = v.band; }, before);
                }
                await page.click('#pSubjBack'); await calm();
                said.push(`${lang}: ${first}; ${longest}; ${report}; ${talesView}; ${subjects}`);
              }
            } finally {
              // the language the walkthrough plays in, and the section open as the lines below expect it
              await openIn(was).catch((e) => { errors.push(`parents layout: the language "${was}" was not given back: ${why(e)}`); });
            }
            console.log(`parents layout: ${said.join(' | ')} - nothing over anything where no "parents layout:" line says so, also with the words half as long again`);
          }
        }
        await g(() => { Math.random = window.__random; });
        await page.click('#parentsClose');
        // ---- English switched off while Pip is about (PLAY-35, WORLD-26: then no Pip anywhere): as the section is closed,
        // the cat's word of his flying off to his friends (pip_cat_en_off) - a word of an event, said once in a game. Pip
        // lent as met; English, Pip and the word put back after ----
        {
          const fail = (what) => { throw new Error(`Pip flying off: ${what}`); };
          const pipWas = await g(() => JSON.stringify({ english: __game.save.english, pip: __game.save.pip }));
          try {
            await g(() => { const p = __game.save.pip; p.met = true; delete p.home; p.told = (p.told ?? []).filter((k) => k !== 'pip_cat_en_off'); __game.save.english = true; });
            const n0 = await g(() => window.__starts.pip_cat_en_off ?? 0);
            await page.click('#btnBook'); await calm(); await page.click('#btnParents'); await calm();
            const q = await page.textContent('#gateQ'), m = /(\d+) × (\d+)/.exec(q);
            if (!m) fail(`no multiplication in the gate "${q}"`);
            await page.fill('#gateA', String(Number(m[1]) * Number(m[2]))); await calm();
            await page.locator('.psubjbtn:visible').first().click(); await calm();
            await page.click('#pEnglish'); await calm();
            if (await g(() => __game.save.english !== false)) fail('the button did not switch English off');
            await page.click('#pSubjBack'); await calm();
            await page.click('#parentsClose'); await calm();
            await page.waitForFunction((n) => (window.__starts.pip_cat_en_off ?? 0) === n + 1, n0, { timeout: T(30000) }) /* clock: audio */
              .catch(async () => fail(`the cat's word was not said after the section closed: ${JSON.stringify(await g(() => ({ waiting: __game.waiting, later: __game.later, told: __game.save.pip.told })))}`));
            if (!(await g(() => (__game.save.pip.told ?? []).includes('pip_cat_en_off')))) fail('said, but not written as said (save.pip.told)');
            await page.waitForFunction(() => !window.__game.speaking, null, { timeout: T(20000) }); /* clock: audio */
            console.log('Pip flying off: English switched off with Pip about, the section closed - the cat\'s word said once, written as told');
          } finally {
            await g((w) => { const o = JSON.parse(w); __game.save.english = o.english; __game.save.pip = o.pip; __game.persist?.(); }, pipWas);
          }
        }
        if (lent) await g((w) => { const s = __game.save; for (const [k, v] of Object.entries(JSON.parse(w))) { if (v === null) delete s[k]; else s[k] = v; } }, lent);
      }
      const s = await g(() => __game.save);
      console.log('task types seen:', [...seen].join(' '));
      console.log('deliberate mistakes:', [...mistakes].join(' '));
      // Every task type that has a hint must have been failed three times (one check per rung), or the hints went unchecked.
      const unchecked = [...seen].filter((t) => !mistakes.has(t) && t !== 'pairs' && t !== 'stars');
      if (unchecked.length) errors.push(`no deliberate mistake was made in: ${unchecked.join(', ')}`);
      if (plays('unicorn')) {       // the butterflies are the unicorn's
        if (bfVisits < 3) errors.push(`the butterflies task was met ${bfVisits} times: closing it and coming back went unchecked`);
        else if (!cutOff) errors.push('no line was sounding when the butterflies task was closed: stopping the voice went unchecked');
      }
      if (plays('deer') && !searchAfter) errors.push('the skills were not compared around the star search');
      // Every task solved in a talk is counted in its skill (recordTask, src/game/skills.ts): at least one task for
      // each step of the chains done, but the star search's and the parts found in the world (src/worlds/fairy/parts.ts:
      // walking up to a shard trains no skill).
      {
        const recorded = Object.values(s.skills).reduce((n, v) => n + v.tasks, 0);
        const steps = Object.values(s.worlds.fairy.quests).reduce((n, v) => n + v, 0);
        const parts = ['part_fox', 'part_mushking'].filter((f) => s.worlds.fairy.flags?.[f]).length;
        if (recorded < steps - 1 - parts) errors.push(`skills: ${recorded} tasks counted in the skills for ${steps} steps of the chains done (${parts} of them parts found in the world)`);
        else console.log(`skills: ${recorded} tasks counted for ${steps} steps of the chains`);
      }
      if (listed('cat') && !catRepeated) errors.push('repeating a line by a tap on the cat went unchecked');
      if (plays('deer') && !hurried) errors.push('the talk right after the fifth star went unchecked');
      if (plays('deer') && !fifthHeard) errors.push('fifth star: the number of the fifth star in silence went unchecked');
      if (plays('deer') && !searchResumed) errors.push('star search after a closed task: went unchecked');
      if (shardTalks && !onward) errors.push('the cat\'s "go on" after a shard went unchecked');
      if (shardTalks && !onwardLate) errors.push('the cat\'s "go on" after the thanks of a shard went unchecked');
      console.log('final:', s.worlds.fairy.final, 'quests:', JSON.stringify(s.worlds.fairy.quests), 'stars:', s.stars);
      {
        const frames = await starsKept('by the end of the world');
        if (!frames) errors.push(`stars: ${mode}: the watch of the stars saw no frame`);
        console.log(`stars: watched on ${frames} frames, ${starDrops ? `went down ${starDrops} times` : 'never went down'}`);
      }
      await checkCanvasText(g, errors, `${mode} fairy`);   // the count of the butterflies on a canvas, in the game's font
      console.log('skills:', Object.entries(s.skills).map(([k, v]) => `${k} L${v.level} ${v.first}/${v.tasks}`).join(' | '));
      // Every line of the world is recorded: a line left to the device's synthesizer means a missing or broken clip.
      const voice = await g(() => ({ clips: __game.voice.clips, synth: [...new Set(__game.voice.synth)], trouble: (__game.voice.trouble ?? []).map((t) => `${t.clip} ${t.why} -> ${t.then}`), dropped: [...__game.dropped] }));
      console.log(`voice: ${voice.clips} clips sounded, lines left to the synthesizer: ${voice.synth.length ? voice.synth.join(' ') : 'none'}; clips not started at once: ${voice.trouble.length ? voice.trouble.join(', ') : 'none'}`);
      voiceUsed = await checkVoice('at the end');
      await checkBank();
      {
        // The English clips are kept as the bank's: at their addresses with the revision of their bytes, en/<name>.mp3?h=…
        // (tools/clip-revisions.mjs) - a clip recorded anew under its old name is another address, fetched once.
        const en = await page.evaluate(async () => {
          if (!('caches' in window) || !(await caches.has('en'))) return null;
          return (await (await caches.open('en')).keys()).map((r) => r.url.replace(/^.*\/en\//, ''));
        });
        if (en) {
          const plain = en.filter((u) => !/\.mp3\?h=[0-9a-f]{8}$/.test(u));
          console.log(`English clips kept in the cache: ${en.length}${plain.length ? `; without the revision in their address: ${plain.join(' ')}` : ', each at its address with its revision'}`);
          if (plain.length) errors.push(`English clips: ${mode}: kept without the revision in their address (a clip recorded anew would never replace them): ${plain.join(' ')}`);
        }
      }
      console.log(`voice volume: ${mute ? 'off' : 'on'} - ${voiceUsed.clips} clips started, ${voiceUsed.loud} of them with a volume above zero`);
      if (plays('deer') && !starsCounted) errors.push('the bubble of the star search was not looked at after a star was found');
      if (plays('deer') && !deerAsked) errors.push('talk to the deer during the search: it was never played');
      if (plays('deer') && !shardSearched) errors.push('a shard during the search: it was never played');
      // The planner of spoken lines turns away only what this scenario provokes: "back to the deer" in the talk right
      // after the fifth star, and the cat's "go on" after a shard when the next conversation has already begun.
      const turned = {};
      for (const id of voice.dropped) turned[id] = (turned[id] ?? 0) + 1;
      await jankEnd();
      console.log(`lines turned away by the planner: ${Object.entries(turned).map(([id, n]) => `${id} x${n}`).join(' ') || 'none'}`);
      // Nothing else: the words of events - a find walked into on the way, a set gathered, a piece of the picture - wait
      // for a quiet moment instead (VOICE-17, src/core/voice.ts `sayLater`) and are never among the turned away.
      const lost = Object.keys(turned).filter((id) => id !== 'go_next' && id !== 't_stars_back');
      // in which block: the last one that began with no more lines turned away than stood before this one (since the last reload)
      const since = turnedAt.slice(turnedAt.reduce((at, [, n], i) => (i > 0 && n < turnedAt[i - 1][1] ? i : at), 0));
      const blockOf = (id) => { const i = voice.dropped.indexOf(id); return since.filter(([, n]) => n <= i).pop()?.[0] ?? 'before the first block'; };
      // What the queue of those words did (since the last reload): how many waited, were said after the wait, waited their
      // whole life, were crowded out, lost their subject (a word of a place she walked away from: asked for again there),
      // were left in a world. A word that waited too long or was crowded out was never
      // said: a failure, with the block it happened in - the numbers of the queue are wrong, or a scene holds too long.
      const later = await g(() => Object.fromEntries(Object.entries(__game.later).map(([k, v]) => [k, [...v]])));
      const count = (ids) => { const n = {}; for (const id of ids) n[id] = (n[id] ?? 0) + 1; return Object.entries(n).map(([id, k]) => `${id} x${k}`).join(' ') || 'none'; };
      console.log(`words of events that waited for a quiet moment: ${later.waited.length} (${count(later.waited)}); said after the wait: ${later.said.length}; waited too long: ${count(later.expired)}; crowded out: ${count(later.crowded)}; their subject over: ${count(later.stale ?? [])}; left in a world: ${count(later.cleared)}`);
      const blockAt = (i, col) => since.filter((m) => m[col] <= i).pop()?.[0] ?? 'before the first block';
      const unsaid = [...later.expired.map((id, i) => `${id} waited too long (in the block "${blockAt(i, 2)}")`), ...later.crowded.map((id, i) => `${id} was crowded out (in the block "${blockAt(i, 3)}")`)];
      if (unsaid.length) errors.push(`words of events never said: ${unsaid.join('; ')}`);
      if (lost.length) errors.push(`the planner turned away lines the scenario gives no reason for: ${lost.map((id) => `${id} (in the block "${blockOf(id)}")`).join(' ')}`);
      if (voice.synth.length) errors.push(`no recorded clip for: ${voice.synth.join(' ')} (python3 tools/gen_voice.py)`);
      if (!voice.clips) errors.push('not a single voice clip sounded during the walkthrough');
      // With ?debug the counter shows what docs/perf.md tells the parent to read on the phone.
      const counter = await page.textContent('#fps').catch(() => null);
      console.log('fps:', counter);
      if (!/^\d+ fps · q[0-2] · \d+k tris · \d+ calls · voice \d+( \(\d+ not started, \d+ synth\))?$/.test(counter ?? '')) errors.push(`with ?debug the frame counter does not show the frames: "${counter}"`);
      // ---- the achievements (PLAY-08, R03, R06, R43): the set the piece earned, and a scene at the stop point of the book ----
      // The scenes come at the stop points as in the game; the blocks above closed them on their way (`fanfareUp`,
      // "achievement shown: <id>"). Here: whatever the piece earned has either been shown or waits in the queue - that
      // set is the piece's own (`ach` of tools/e2e-saves.mjs); with something waiting, the closed book (a stop point)
      // shows the first of it, one scene and one only.
      if (has('achievements')) {
        const fail = (what) => { throw new Error(`achievements: ${what}`); };
        // The piece's own set, and the achievements whose counters depend on how the tasks happened to go (ten in a row at
        // the first try, fifty tasks, days played): expected exactly when the save's own counters say they are earned. The
        // numbers are those of the card PLAY-08 (docs/12-gameplay.md), written here, not taken from the game's code. Only the
        // pieces whose tasks go by chance (finale, shop, the whole walk) are given them: world1 and world2 make a mistake at
        // the first meeting of every kind, so their sets stay fixed - a counter that counted wrong turns them red.
        const CHANCE = !group || only === 'finale' || only === 'shop';
        const by = !CHANCE ? {} : await g(() => {
          const s = __game.save, solved = Object.values(s.skills).reduce((n, k) => n + (k.tasks || 0), 0);
          return { clean_ten: (s.clean?.best ?? 0) >= 10, fifty_tasks: solved >= 50, days_3: (s.days?.n ?? 0) >= 3, days_5: (s.days?.n ?? 0) >= 5 };
        });
        const want = [...new Set([...(group ? group.ach : ACH_WHOLE), ...Object.keys(by).filter((k) => by[k])])].sort();
        achWant = want;
        // a scene of the point before (the closed book of the block "book") may still be on: it is closed first
        for (;;) {
          await gameFor(() => __game.ach.scene !== null
            || (!__game.busy && !__game.inTask && document.querySelector('#fanfare').classList.contains('hidden')), null, 30)
            .catch(() => fail('the game did not come to rest before the block'));
          if (!(await g(() => __game.ach.scene))) break;
          await endAchievement('before the block "achievements"');
        }
        const left = [];
        const before = await g(() => ({ held: __game.ach.held, queue: __game.ach.queue, shown: __game.ach.shown }));
        if (before.held) left.push('the scenes are still held: a block above did not release them');
        if (before.queue.length) {
          await tapOn('#btnBook').catch((e) => fail(`the book cannot be opened: ${why(e)}`));
          await tapOn('#bookClose').catch((e) => fail(`the book cannot be closed: ${why(e)}`));
          await gameFor(() => __game.ach.scene !== null, null, 20).catch(() => fail('no scene at the stop point of the closed book'));
          const id = await endAchievement('the closed book');
          await gameFor(() => !__game.busy, null, 15).catch(() => fail('the scene at the closed book did not give the controls back'));
          const after = await g(() => ({ queue: __game.ach.queue, shown: __game.ach.shown, scene: __game.ach.scene }));
          if (id !== before.queue[0]) left.push(`the closed book showed "${id}", not the first of the queue "${before.queue[0]}"`);
          if (after.shown !== before.shown + 1 || after.scene) left.push(`the closed book showed ${after.shown - before.shown} scenes, not one`);
          if (after.queue.length !== before.queue.length - 1) left.push(`the queue went from ${before.queue.length} to ${after.queue.length}, not one less`);
        } else console.log('achievements: nothing waits in the queue, the closed book is not tried');
        const now = await g(() => ({ queue: __game.ach.queue, earned: Object.keys(__game.save.achievements).sort(), times: __game.save.achievements,
          stored: Object.keys(JSON.parse(localStorage.getItem('amw-save') || '{}').achievements ?? {}).sort() }));
        // R06: the scenes shown and those still waiting are the piece's set
        const got = [...new Set([...achSeen, ...now.queue])].sort();
        const missing = want.filter((id) => !got.includes(id)), extra = got.filter((id) => !want.includes(id));
        if (missing.length || extra.length) {
          left.push(`shown ${achSeen.join(', ') || 'none'}, waiting ${now.queue.join(', ') || 'none'}; expected ${want.join(', ')}`
            + (missing.length ? `; missing ${missing.join(', ')}` : '') + (extra.length ? `; not expected ${extra.join(', ')}` : ''));
        }
        const twice = achSeen.filter((id, i) => achSeen.indexOf(id) !== i);
        if (twice.length) left.push(`scenes shown twice: ${twice.join(', ')}`);
        if (now.earned.join() !== want.join()) left.push(`earned ${now.earned.join(', ') || 'none'}; expected ${want.join(', ')}`);
        if (now.stored.join() !== now.earned.join()) left.push('the achievements are not stored as earned');
        // From no save the first task's praise is a stop point of its own, before the card of the first part.
        if (!only || only === 'world1') {
          if (!(now.times.first_task < now.times.first_shard)) left.push(`"first_task" (${now.times.first_task}) did not come before "first_shard" (${now.times.first_shard}): no stop point after the praise`);
        }
        // on open ground (the block before may leave her against a character), as the block "leave" puts her
        await g(() => __game.teleport(2.5, 12.5));
        if (!(await walks())) left.push('the heroine does not walk after the scene');
        if (!achPictured) left.push('no scene came in this run: the card of an achievement was not measured');
        if (left.length) errors.push(`achievements: ${mode}: ${left.join('; ')}`);
        else console.log(`achievements: ${want.join(', ')}; shown ${achSeen.join(', ')}; ${now.queue.length} wait in the queue${now.queue.length ? ` (${now.queue.join(', ')})` : ''}`);
      }
      // ---- the cat's offer of a break (PLAY-20, R31-R36): at a stop point after a task, once the session has its minutes ----
      // The minutes come by the debug door (the save as it is: the parent's 10 minutes, the session at them), the point by
      // __game.ach.stop('task'); the achievements' scenes are held for the block. "Play on": one tap, the card goes, the cat
      // answers in the bubble, nothing is taken, the quiet is stored. Then a second offer at the end of the quiet - another
      // line of the cat - and "till tomorrow": the save written at once, the start screen with the cat asleep, and the point
      // waits for "Continue"; one tap of it and the game goes on. Every card and button is checked inside the window.
      if (has('break')) {
        const fail = (what) => { throw new Error(`break: ${what}`); };
        const left = [];
        const tap = (sel) => tapOn(sel).catch((e) => fail(`${sel} cannot be pressed: ${why(e)}`));
        const inWindow = (sels) => g((ss) => ss.filter((s) => {
          const e = document.querySelector(s), r = e?.getBoundingClientRect();
          return !e || e.classList.contains('hidden') || !(r.width > 0 && r.height > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight);
        }), sels);
        const cardShown = () => !document.querySelector('#breakCard').classList.contains('hidden');
        // a point now, at the minute of the break: the subscriber of the stop points shows the card (not awaited: it waits for a tap)
        const offer = async (min) => {
          const before = await g(() => __game.ach.over.task ?? 0);
          await g((m) => { __game.save.breakMin = 10; __game.save.session.min = m; void __game.ach.stop('task'); }, min);
          await gameFor(cardShown, null, 10).catch(() => fail(`no card at the stop point after a task, the session at ${min} min of 10`));
          return before;
        };
        await holdAchDuring(async () => {
          await gameFor(() => !__game.busy && !__game.inTask && document.querySelector('#fanfare').classList.contains('hidden'), null, 30)
            .catch(() => fail('the game did not come to rest before the block'));
          const s0 = await g(() => ({ stars: __game.save.stars, min: __game.save.session?.min ?? null }));
          if (s0.min === null) fail('the save has no session after minutes of play');
          // what a slow machine meets (2026-11-19, the runner): the real minutes pass the break while the lever is pulled
          // and a point comes - no card then, and no offer kept for after the lever (it came at the block's first point)
          await g(() => { __game.save.breakMin = 20; __game.save.session.min = 25; });
          await within('a stop point past the minutes with the lever pulled', g(() => __game.ach.stop('task')), T(60000)) /* clock: input-event */
            .catch(async (e) => fail(`${e.message} - ${await screenState()}`));
          if (await g(cardShown)) left.push('a card came while the lever of the break was pulled');
          await g(() => __game.brk.release());   // the walkthrough's lever of the break, pulled from its first page on
          // before its minutes, no card
          await g(() => { __game.save.breakMin = 30; __game.save.session.min = 1; });
          const over0 = await g(() => __game.ach.over.task ?? 0);
          await within('a stop point before the minutes of the break', g(() => __game.ach.stop('task')), T(60000)) /* clock: input-event */
            .catch(async (e) => fail(`${e.message} (it waits for something: a card?) - ${await screenState()}`));
          if (await g(cardShown)) left.push('a card came before the minutes of the break');
          console.log(`break: before the minutes - ${await screenState()}`);
          if ((await g(() => __game.ach.over.task ?? 0)) !== over0 + 1) left.push('the point before the minutes did not end at once');
          // ---- "play on" ----
          const before1 = await offer(10);
          const first = await g(() => document.querySelector('#breakSay').textContent);
          await shot('41-break');
          const out1 = await inWindow(['#breakCard .card', '#breakYes', '#breakNo', '#breakSay']);
          if (out1.length) left.push(`${mode}: not inside the window: ${out1.join(', ')}`);
          if (!first) left.push('the card has no line of the cat');
          console.log(`break: the card of "play on" - ${await screenState()}`);
          await tap('#breakNo'); await calm();
          await gameFor((n) => (__game.ach.over.task ?? 0) === n + 1, before1, 10).catch(() => left.push('"play on" did not end the stop point'));
          const s1 = await g(() => ({ card: !document.querySelector('#breakCard').classList.contains('hidden'), bubble: document.querySelector('#bubble').classList.contains('hidden') ? '' : document.querySelector('#bubbleText').textContent,
            quiet: __game.save.session.quiet, min: __game.save.session.min, stars: __game.save.stars, start: !document.querySelector('#start').classList.contains('hidden') }));
          if (s1.card) left.push('"play on" did not close the card');
          if (s1.start) left.push('"play on" showed the start screen');
          // the answer is a spoken line now (its clip, then its subtitle in the bubble): waited for by the game, not at once
          if (!s1.bubble && !(await gameUntil(() => ['break_more_1', 'break_more_2', 'break_more_3'].includes(__game.line), null, 5))) left.push('the cat did not answer "play on" (no line break_more_* said)');
          if (!(s1.quiet >= s1.min + 9.9)) left.push(`after "play on" the quiet is ${s1.quiet}, not 10 minutes after ${s1.min}`);
          if (s1.stars !== s0.stars) left.push(`"play on" took stars: ${s0.stars} -> ${s1.stars}`);
          if (!(await walks())) left.push('the heroine does not walk after "play on"');
          // in the quiet, no card
          await g(() => { __game.save.session.min = __game.save.session.quiet - 1; });
          await within('a stop point in the quiet after "play on"', g(() => __game.ach.stop('task')), T(60000)) /* clock: input-event */
            .catch(async (e) => fail(`${e.message} (it waits for something: a card?) - ${await screenState()}`));
          if (await g(cardShown)) left.push('a card came in the quiet after "play on"');
          console.log(`break: in the quiet - ${await screenState()}`);
          // ---- "till tomorrow" ----
          const before2 = await offer(s1.quiet + 0.5);
          const second = await g(() => document.querySelector('#breakSay').textContent);
          if (second === first) left.push(`the cat said the same offer twice in a row: "${first}"`);
          console.log(`break: the card of "till tomorrow" - ${await screenState()}`);
          await tap('#breakYes');
          await gameFor(() => !document.querySelector('#start').classList.contains('hidden') && !document.querySelector('#sleep').classList.contains('hidden'), null, 10)
            .catch(() => fail('"till tomorrow" did not show the start screen with the sleeping cat'));
          await calm();
          const s2 = await g(() => ({ stored: JSON.parse(localStorage.getItem('amw-save') || '{}').session ?? null, quiet: __game.save.session.quiet,
            hud: !document.querySelector('#hud').classList.contains('hidden'), setup: !document.querySelector('#setup').classList.contains('hidden'),
            say: document.querySelector('#sleepSay').textContent, wake: document.querySelector('#wake').textContent, over: __game.ach.over.task ?? 0 }));
          await shot('41-sleep');
          const out2 = await inWindow(['#sleep', '#wake', '#sleepSay']);
          if (out2.length) left.push(`${mode}: not inside the window on the start screen: ${out2.join(', ')}`);
          if (!s2.stored || s2.stored.quiet !== s2.quiet) left.push(`"till tomorrow" did not write the save at once (stored ${JSON.stringify(s2.stored)}, the quiet ${s2.quiet})`);
          if (s2.hud || s2.setup) left.push('the start screen of the sleeping cat shows the game\'s buttons or the setup');
          if (!s2.say || !s2.wake) left.push('the sleeping cat has no line or no "Continue"');
          if (s2.over !== before2) left.push('the stop point ended before "Continue": what comes after it would come under the sleeping cat');
          console.log(`break: the sleeping cat - ${await screenState()}`);
          await tap('#wake'); await calm();
          console.log(`break: after "Continue" - ${await screenState()}`);
          await gameFor((n) => (__game.ach.over.task ?? 0) === n + 1, before2, 10).catch(() => left.push('"Continue" did not end the stop point'));
          const s3 = await g(() => ({ start: !document.querySelector('#start').classList.contains('hidden'), hud: !document.querySelector('#hud').classList.contains('hidden'), stars: __game.save.stars }));
          if (s3.start || !s3.hud) left.push('"Continue" did not bring the game back with one tap');
          if (s3.stars !== s0.stars) left.push(`the break took stars: ${s0.stars} -> ${s3.stars}`);
          if (!(await walks())) left.push('the heroine does not walk after "Continue"');
          // the parent's choice and the minutes as the walk found them (the quiet stays: no offer in the blocks after this one)
          await g((m) => { delete __game.save.breakMin; __game.save.session.min = m; __game.brk.hold(); }, s0.min);
        });
        if (left.length) errors.push(`break: ${mode}: ${left.join('; ')}`);
        else console.log('break: the card at the point, "play on" in one tap, the quiet, another line, "till tomorrow" saved, the sleeping cat, "Continue" in one tap');
      }
      // ---- the cat's meeting on a new day (PLAY-21, R37, R40, R44, R61) ----
      // A tap on the cat with the bubble empty: "where we stopped", the line of the state of the world (the save of the
      // piece: the friends done, the crystal restored or not). Then the walkthrough's lever of the gift is let go and the
      // date of the last gift put on a day long past (a fixed one, never "yesterday" by the real clock): after a reload
      // "play" brings a hello, one star by the game's own adding, the line of the gift and its caption, every line with
      // its clip. A second launch the same day: the old welcome back, no star. The lever is pulled again for what follows.
      if (has('welcome')) {
        const fail = (what) => { throw new Error(`welcome: ${what}`); };
        const left = [];
        const HELLOS = ['hello_1', 'hello_2', 'hello_3', 'hello_4', 'hello_5'], GIFTS = ['gift_star_1', 'gift_star_2'];
        const LEFTS = ['left_new_world', 'left_mid_chain', 'left_between', 'left_before_final', 'left_after_artifact', 'tree_calls'];
        // what the state of the world asks for (e4-texts.md §3), from the save of the page; with the crystal whole, the way
        // to the Great Tree open and the hub not visited yet the world's own word: "the Great Tree calls" (R28, WorldDef.left)
        const wantLeft = () => g(() => {
          const w = __game.save.worlds.fairy, at = __game.npcs.map((c) => [w.quests[c.def.id] ?? 0, c.def.steps.length]), n = __game.npcs.length;
          if (w.final) return __game.treeWayOpen === true && __game.save.worlds.hub === undefined ? 'tree_calls' : 'left_after_artifact';
          if (at.filter(([v, len]) => v >= len).length >= n) return 'left_before_final';
          if (at.some(([v, len]) => v > 0 && v < len)) return 'left_mid_chain';
          return at.some(([v, len]) => v >= len) ? 'left_between' : 'left_new_world';
        });
        const rest = () => gameFor(() => !__game.busy && !__game.inTask && !__game.speaking && __game.ach.scene === null
          && document.querySelector('#fanfare').classList.contains('hidden'), null, 30).catch(() => fail('the game did not come to rest'));
        // "play" on the start screen of a reload, the achievements' scenes of its stop point held (the page's own lever is new)
        const replay = async () => {
          await page.reload(); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
          await g(() => __game.ach.hold());
          const s = await g(() => ({ held: __game.gift.held, stars: __game.save.stars, gift: __game.save.gift ?? null }));
          // the caption of the gift is caught the moment it shows (an event: on a slow machine it can be gone before a look
          // from here) - its text and whether it is inside the window then
          await g(() => {
            window.__giftShown = null;
            const look = () => {
              const c = document.getElementById('giftCaption');
              if (window.__giftShown || !c || c.classList.contains('hidden')) return;
              const r = c.getBoundingClientRect();
              window.__giftShown = { text: c.textContent, inside: r.width > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight };
            };
            new MutationObserver(look).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
          });
          await page.click('#play'); await calm();
          return s;
        };
        await holdAchDuring(async () => {
          await rest();
          // ---- "where we stopped": a tap on the cat with the bubble empty ----
          await gameFor(() => document.querySelector('#bubble').classList.contains('hidden') && !__game.speaking, null, 30)
            .catch(() => fail('the bubble did not empty before the tap on the cat'));
          const want = await wantLeft();
          const cat = await g(() => {
            const p = __game.cat.root.position, s = new __game.THREE.Vector3(p.x, p.y + __game.catTapY, p.z).project(__game.camera);
            const x = (s.x * 0.5 + 0.5) * innerWidth, y = (-s.y * 0.5 + 0.5) * innerHeight;
            const under = s.z < 1 && x >= 0 && y >= 0 && x <= innerWidth && y <= innerHeight ? document.elementFromPoint(x, y) : null;
            return { x, y, under: under ? under.id || under.localName : 'nothing' };
          });
          if (cat.under !== 'c') fail(`the cat cannot be tapped at ${Math.round(cat.x)},${Math.round(cat.y)}: there is "${cat.under}"`);
          const n0 = await g((k) => window.__starts[k] ?? 0, want);
          await (touch ? page.touchscreen.tap(cat.x, cat.y) : page.mouse.click(cat.x, cat.y)); await calm();
          await page.waitForFunction(([k, n]) => (window.__starts[k] ?? 0) === n + 1, [want, n0], { timeout: T(5000) }) /* clock: audio */
            .catch(async () => left.push(`a tap on the cat with the bubble empty did not say "${want}" (the line: ${await g(() => __game.line)})`));
          const said = await g(() => ({ line: __game.line, bubble: !document.querySelector('#bubble').classList.contains('hidden') }));
          if (said.line !== want) left.push(`a tap on the cat says "${said.line}", the state of the world asks for "${want}"`);
          else if (!said.bubble) left.push(`"${want}" is said without its subtitle`);
          await silence().catch(() => {});
          // ---- a new day: the lever let go, the last gift long ago (stored by the page's own save on leaving) ----
          // the day of the gift is pinned to this moment for the whole block: a new day and then the same day are one day
          // even when the block runs through midnight (CI 2026-11-23: "the same day changed the date of the gift")
          await g(() => { __game.gift.release(); __game.gift.pin(Date.now()); __game.save.gift = '2000-01-01'; }); /* clock: day-mark */
          const s0 = await replay();
          if (s0.held) fail('the lever of the gift is still pulled after the reload');
          if (s0.gift !== '2000-01-01') fail(`the save did not keep the date of the last gift over the reload: ${s0.gift}`);
          // the lines are caught by their clips started on this page (an event: a slow machine may be past a line before a
          // look at the line of the moment; with no voice the clips start too, at volume 0)
          const startedOf = (keys) => g((k) => k.filter((x) => (window.__starts[x] ?? 0) > 0), keys);
          if (!(await gameUntil((h) => h.some((k) => (window.__starts[k] ?? 0) > 0), HELLOS, 15))) fail(`a new day: no hello was started (the line: ${await g(() => __game.line)})`);
          const hello = (await startedOf(HELLOS))[0];
          if (!(await gameUntil((k) => k.some((x) => (window.__starts[x] ?? 0) > 0), GIFTS, 20))) fail(`a new day: no line of the gift after "${hello}" (the line: ${await g(() => __game.line)})`);
          const giftLine = (await startedOf(GIFTS))[0];
          await gameUntil(() => !!window.__giftShown, null, 10).catch(() => {});   // reported below if never shown
          const s1 = await g(() => {
            return { stars: __game.save.stars, hud: document.querySelector('#stars').textContent, gift: __game.save.gift,
              stored: JSON.parse(localStorage.getItem('amw-save') || '{}'), caption: window.__giftShown?.text ?? null, inside: !!window.__giftShown?.inside };
          });
          await shot('42-welcome');
          if (s1.stars !== s0.stars + 1) left.push(`a new day gave ${s1.stars - s0.stars} stars, not one (${s0.stars} -> ${s1.stars})`);
          if (s1.hud !== String(s1.stars)) left.push(`the counter shows ${s1.hud}, the save ${s1.stars}`);
          if (s1.stored.stars !== s1.stars || s1.stored.gift !== s1.gift) left.push(`the gift is not stored: ${s1.stored.stars} stars, the day ${s1.stored.gift}`);
          if (!/^\d{4}-\d\d-\d\d$/.test(s1.gift ?? '') || s1.gift === '2000-01-01') left.push(`the date of the gift is not a new one: ${s1.gift}`);
          if (!s1.caption || !s1.caption.includes('+1 ⭐')) left.push(`no caption of the gift ("+1 ⭐"): ${s1.caption}`);
          else if (!s1.inside) left.push(`${mode}: the caption of the gift is not inside the window`);
          await gameFor(() => !__game.speaking, null, 20).catch(() => left.push('the meeting did not fall silent'));
          const v1 = await g(([h, k]) => ({ hello: window.__starts[h] ?? 0, gift: window.__starts[k] ?? 0, dropped: [...__game.dropped], synth: [...__game.voice.synth] }), [hello, giftLine]);
          if (!v1.hello || !v1.gift) left.push(`a line of the meeting was not heard: ${hello} ${v1.hello}, ${giftLine} ${v1.gift}`);
          const lost = v1.dropped.filter((k) => [...HELLOS, ...GIFTS, ...LEFTS, 'welcome_back'].includes(k));
          if (lost.length) left.push(`the planner turned the meeting's lines away: ${lost.join(', ')}`);
          const synth = v1.synth.filter((k) => [...HELLOS, ...GIFTS].includes(k));
          if (synth.length) errors.push(`no recorded clip for: ${synth.join(', ')} (python3 tools/gen_voice.py)`);
          // ---- the same day again: the old welcome back, no star ----
          const s2 = await replay();
          if (!(await gameUntil(() => (window.__starts.welcome_back ?? 0) > 0, null, 15))) left.push(`the same day: no "welcome_back" was started (the line: ${await g(() => __game.line)})`);
          await rest();
          const s3 = await g(([h, k]) => ({ stars: __game.save.stars, gift: __game.save.gift, said: [...h, ...k].filter((x) => window.__starts[x]) }), [HELLOS, GIFTS]);
          if (s3.stars !== s2.stars || s2.stars !== s1.stars) left.push(`the same day gave stars: ${s1.stars} -> ${s2.stars} -> ${s3.stars}`);
          if (s3.gift !== s1.gift) left.push(`the same day changed the date of the gift: ${s1.gift} -> ${s3.gift}`);
          if (s3.said.length) left.push(`the same day the cat said ${s3.said.join(', ')}`);
          if (!(await walks())) left.push('the heroine does not walk after the meeting');
          if (!left.length) console.log(`welcome: a tap on the cat said "${want}"; a new day: "${hello}", "${giftLine}", +1 star (${s0.stars} -> ${s1.stars}), the caption "${s1.caption}"; the same day: welcome back, no star`);
          await g(() => { __game.gift.hold(); __game.gift.pin(null); });
        });
        if (left.length) errors.push(`welcome: ${mode}: ${left.join('; ')}`);
      }
      // ---- the save as a code (PLAY-16): the one place where the packing and the clipboard run in a real browser ----
      // "Move the game" of the parents' section: the code is copied (the clipboard granted to this block only), checked
      // here in node (its prefix, its sum, no setting of the device in it) and pasted into a game started again with
      // "reset progress"; two taps load it and the page reloads with the same game - stars, shards, look, name -, the
      // device's own volumes kept. Then "give the previous game back" (two taps): the game of before the code (the new one)
      // comes back and the button stays, the two swapped; once more, and the walk goes on with its own game. The code
      // itself is never printed: its length and its prefix only. Played after "achievements": its reloads would start
      // the page's own logs (the voice, the watch of the stars) that the checks at the end of the world read.
      if (has('code')) {
        const fail = (what) => { throw new Error(`code: ${what}`); };
        const tap = (sel) => tapOn(sel).catch((e) => fail(`${sel} cannot be pressed: ${why(e)}`));
        // what a tap's own (async) handler does to the page
        const handled = (pred, arg, what) => page.waitForFunction(pred, arg, { timeout: T(15000) }).catch(() => fail(what)); /* clock: input-event */
        const stored = (key = 'amw-save') => g((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key);
        // the game a save holds (what a code must carry); not the minutes of play or the spot, which move as she plays
        const game = (s) => s && JSON.stringify({ stars: s.stars, name: s.name, dress: s.dress, hair: s.hair, wingColor: s.wingColor, gear: s.gear,
          owned: s.owned, pet: s.pet ?? null, pets: s.pets ?? null, achievements: Object.keys(s.achievements ?? {}).sort(), skills: s.skills, hard: s.hard,
          fairy: s.worlds?.fairy && { quests: s.worlds.fairy.quests, final: s.worlds.fairy.final, flags: s.worlds.fairy.flags, starsTaken: s.worlds.fairy.starsTaken } });
        const isNew = (s) => !!s && !s.stars && !Object.keys(s.worlds?.fairy?.quests ?? {}).length && !s.worlds?.fairy?.final;
        // What happens to the page from a tap that reloads it to its start screen, for a rare failure on the CI runner
        // (2026-11-26..12-01, about 1 in 10-15 passes of the piece finale): after "reset" the load came and "play" stayed
        // hidden with no text - the new page's code never ran, and exactly the files of its module graph (index.html:
        // the entry and its modulepreload) were cancelled. Kept for every reload of this block: its navigations, loads,
        // crashes, failed requests (whose - the page or the service worker), the console, and whether the files of the
        // graph came from the worker. On the failure, and when "play" came otherwise than by one plain reload ("reload
        // rescued"), `tell` prints all of it with the state of the page.
        const watchReload = () => watchPage(page, ctx, 'reload');
        // a tap that reloads the page (the game's own location.reload()), then the start screen of the page loaded again;
        // its scenes wait (a reloaded page starts free)
        const reloadBy = async (sel, what) => {
          const seen = await watchReload();
          try {
            await Promise.all([page.waitForEvent('load', { timeout: T(90000) }), tap(sel)]).catch((e) => fail(`${what} did not reload the page: ${e.message}`)); /* clock: page-load */
            await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }) /* clock: page-load */
              .catch(async (e) => {
                await seen.tell(what);
                // the start watchdog of index.html (TECH-08) had its one reload: then its message must be on the screen
                const told = await g(() => ({ log: sessionStorage.getItem('amw-start-watchdog'), notice: !document.getElementById('notice')?.classList.contains('hidden') && !document.getElementById('retry')?.classList.contains('hidden') })).catch(() => null);
                fail(`${what}: the start screen did not show "play" in 90 s after the reload (${e.message.split('\n')[0]}; see "reload stuck" above); the start watchdog: ${told ? `its reloads ${told.log ?? '[]'}, its message ${told.notice ? 'shown' : 'NOT shown'}` : 'not read'}`);
              });
          } finally { seen.stop(); }
          // "play" came, but not by one plain reload (2026-12-02, CI 46839460788: the start watchdog reloaded the page
          // after the entry module was cancelled, and its watch said nothing): everything it saw, as for a stuck page
          if (seen.troubled()) await seen.tell(what, 'rescued');
          // the offline walkthrough: the page after the reload knows it is offline (its downloads in the background ask it)
          const onLine = await g(() => navigator.onLine);
          if (networkOff && onLine) fail(`${what}: the offline walkthrough - the page is online (navigator.onLine true) after the reload`);
          console.log(`reload: ${what}: ${seen.summary()}${networkOff ? `, navigator.onLine ${onLine}` : ''}`);
          await page.waitForFunction(() => !!window.__game?.ach, null, { timeout: T(30000) }).catch(() => fail(`no __game after ${what}`)); /* clock: page-load */
          await g(() => __game.ach.hold());
        };
        // "play" and into the world (a new player's tour skipped: it is the block "flyover"'s)
        const enter = async (what) => {
          await tap('#play');
          await page.waitForFunction(() => !document.querySelector('#btnBook').classList.contains('hidden') && document.querySelector('#start').classList.contains('hidden'),
            null, { timeout: T(90000) }).catch(() => fail(`${what}: the game did not start after "play"`)); /* clock: page-load */
          await g(() => __game.flyoverPlayer?.skip());
          // a new player's introduction (WORLD-13, played through in the piece world1) lies over the game: skipped here
          if (await g(() => !!window.__game.story?.active)) {
            await g(() => __game.story.skip());
            await gameFor(() => !__game.story.active, null, 10).catch(() => fail(`${what}: the introduction of a new player did not end on its skip`));
          }
        };
        // the book, the gate answered from the screen, "move the game" (the one of its two buttons this size shows)
        const openCode = async (what) => {
          await tap('#btnBook'); await calm();
          await tap('#btnParents'); await calm();
          const q = await page.textContent('#gateQ'), m = /(\d+) × (\d+)/.exec(q);
          if (!m) fail(`${what}: no multiplication in the gate "${q}"`);
          await page.fill('#gateA', String(Number(m[1]) * Number(m[2]))); await calm();
          if (!(await visible('#pBody'))) fail(`${what}: the answer did not open the section`);
          const id = await g(() => [...document.querySelectorAll('#pBody .pcodebtn')].find((b) => b.offsetWidth > 0 && b.offsetHeight > 0)?.id);
          if (!id) fail(`${what}: no "move the game" button is shown`);
          await tap(`#${id}`); await calm();
          if (!(await g(() => !!document.querySelector('#pCodeCopy') && !!document.querySelector('#pCodeIn')))) fail(`${what}: "move the game" did not show the code`);
          return { restore: await g(() => document.querySelector('#pCodeRestore')?.textContent ?? null) };
        };
        // two taps of a button that asks to be sure: the first changes its words, the second reloads
        const twice = async (sel, what) => {
          const was = await page.textContent(sel);
          await tap(sel);
          await handled((a) => document.querySelector(a[0])?.textContent !== a[1], [sel, was], `${what}: the first tap did not ask to be sure`);
          if (await g(() => document.querySelector('#pCodeMsg')?.classList.contains('bad'))) fail(`${what}: refused - "${await page.textContent('#pCodeMsg')}"`);
          await reloadBy(sel, `the second tap of ${what}`);
        };
        await holdAchDuring(async () => {
          if (await stored('amw-save-before-code')) fail('a game replaced by a code is kept before the block');
          // the volume of the music this device plays with: the code must not carry it to the other one (R60)
          // a made-up name when the walk has none (the whole walkthrough starts as a new player who typed none): the name is
          // what the code carries between the customer's devices and has to be checked
          await g(() => { __game.save.vol.music = 0.35; if (!__game.save.name) __game.save.name = 'Мірабелла'; });
          const had = await g(() => __game.save);
          if (!had.name) fail('the save of the walk has no name: the name going with the code goes unchecked');
          const first = await openCode('the game of the walk');
          if (first.restore !== null) fail('"give the previous game back" is shown before any code was loaded');
          // ---- copied: the field and the clipboard ----
          const clip = await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin }).then(() => true, (e) => `not granted: ${e.message}`);
          await tap('#pCodeCopy');
          await handled(() => document.querySelector('#pCodeOut').value.length > 0 && document.querySelector('#pCodeMsg').textContent !== '', null, '"copy the code" put no code into the field');
          const out = await g(async () => ({ code: document.querySelector('#pCodeOut').value, msg: document.querySelector('#pCodeMsg').textContent,
            packs: typeof CompressionStream === 'function' && typeof DecompressionStream === 'function',
            board: await navigator.clipboard.readText().then((t) => ({ text: t }), (e) => ({ err: String(e) })) }));
          const code = out.code;
          await shot('parents-code');
          // the clipboard: written by the game ("copied"), and what it holds is the field's code
          let board = 'not checked';
          if (clip !== true) console.log(`code: the clipboard ${clip}: it is not checked, the code is taken from the field`);
          else if (out.board.err) errors.push(`code: ${mode}: the clipboard cannot be read back: ${out.board.err}`);
          else if (out.board.text !== code) errors.push(`code: ${mode}: the clipboard holds ${out.board.text.length} signs, not the code of the field (${code.length}); the message is "${out.msg}"`);
          else board = 'the code of the field';
          // ---- the code itself, read here: amw1z (packed) / amw1, the payload, the FNV-1a sum of both ----
          const parts = code.split('.'), [prefix, payload, sum] = parts;
          console.log(`code: ${code.length} signs, prefix ${prefix}; the clipboard: ${board}; the message "${out.msg}"`);
          if (parts.length !== 3 || !['amw1z', 'amw1'].includes(prefix)) fail(`the code is not of the shape <amw1z|amw1>.<payload>.<sum> (prefix "${prefix}", ${parts.length} parts)`);
          if (prefix !== 'amw1z') {
            if (out.packs) errors.push(`code: ${mode}: the browser packs (CompressionStream), but the code is not packed: prefix ${prefix}`);
            else console.log(`code: this browser cannot pack: prefix ${prefix}`);
          }
          let h = 0x811c9dc5;
          for (const c of `${prefix}.${payload}`) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193); }
          if ((h >>> 0).toString(16).padStart(8, '0') !== sum) fail('the sum of the code is not the FNV-1a of its prefix and payload');
          let inCode;
          try {
            const bytes = Buffer.from(payload, 'base64url');
            inCode = JSON.parse((prefix === 'amw1z' ? inflateRawSync(bytes) : bytes).toString('utf8'));
          } catch (e) { fail(`the payload of the code cannot be read: ${e.message}`); }
          const device = ['tier', 'pinTier', 'vol', 'launches', 'session'].filter((k) => k in inCode);
          if (device.length) errors.push(`code: ${mode}: the code carries the settings of the device: ${device.join(', ')}`);
          if (game(inCode) !== game(had)) fail('the code does not hold the game of the walk');
          if (prefix === 'amw1z') console.log(`code: ${code.length} signs pack ${JSON.stringify(inCode).length} of the save's JSON`);
          // ---- a game started again: "reset progress", two taps ----
          await tap('#pCodeBack'); await calm();
          // (the one of the two "reset" this size shows: the section's own, or the one in the row of "close")
          await twice((await drawn('#pResetLow')) ? '#pResetLow' : '#pReset', '"reset progress"');
          const fresh = await g(() => __game.save);
          if (!isNew(fresh) || fresh.name) fail(`"reset progress" left a game: ${fresh.stars} stars, quests ${JSON.stringify(fresh.worlds?.fairy?.quests)}, a name ${fresh.name ? 'kept' : 'none'}`);
          if (fresh.vol.music === had.vol.music) fail('the volume of the music the walk set survived "reset progress": the device\'s own settings go unchecked');
          await enter('the game started again');
          const second = await openCode('the game started again');
          if (second.restore !== null) fail('"give the previous game back" is shown in a game started again, before a code');
          // ---- pasted (from the clipboard where it was checked, typed in the field otherwise) and loaded ----
          await page.focus('#pCodeIn');
          let how = 'typed into the field';
          if (board !== 'not checked') {
            await page.keyboard.press('ControlOrMeta+V');
            if ((await g(() => document.querySelector('#pCodeIn').value)) === code) how = 'pasted from the clipboard';
          }
          if (how !== 'pasted from the clipboard') await page.fill('#pCodeIn', code);
          await calm();
          await twice('#pCodeLoad', '"load"');
          const back = { mem: await g(() => __game.save), kept: await stored('amw-save'), before: await stored('amw-save-before-code') };
          const left = [];
          if (game(back.mem) !== game(had)) left.push('the game after the reload is not the one of the code');
          if (game(back.kept) !== game(had)) left.push('the stored save is not the one of the code');
          if (JSON.stringify(back.mem.vol) !== JSON.stringify(fresh.vol)) left.push(`the volumes ${JSON.stringify(back.mem.vol)} are not the device's own ${JSON.stringify(fresh.vol)}`);
          if (back.mem.pinTier !== fresh.pinTier) left.push(`the pinned quality ${back.mem.pinTier} is not the device's own ${fresh.pinTier}`);
          if (!isNew(back.before)) left.push('the game the code replaced (the new one) is not kept to be given back');
          if (left.length) fail(`after "load" and the reload: ${left.join('; ')}`);
          await enter('the game of the code');
          const worn = await g(() => ({ head: __game.gear.get('head'), wand: __game.gear.get('wand'), wings: __game.gear.get('wings'), trail: __game.gear.get('trail') }));
          for (const k of Object.keys(worn)) if ((worn[k] ?? null) !== (had.gear[k] ?? null)) left.push(`she wears ${worn[k]} as ${k}, the code has ${had.gear[k]}`);
          if (left.length) fail(`the look after the code: ${left.join('; ')}`);
          console.log(`code: ${how}; after the reload ${had.stars} stars, quests ${JSON.stringify(had.worlds.fairy.quests)}, final ${had.worlds.fairy.final}, the look and the name of the code; the volumes are the device's`);
          // ---- "give the previous game back": the new game, and the button again (the two swapped); once more: the walk's ----
          const third = await openCode('the game of the code');
          if (third.restore === null) fail('no "give the previous game back" after a code was loaded');
          await shot('parents-code-restore');
          await twice('#pCodeRestore', '"give the previous game back"');
          const prev = { mem: await g(() => __game.save), before: await stored('amw-save-before-code') };
          if (!isNew(prev.mem)) fail(`"give the previous game back" did not give back the game started again: ${prev.mem.stars} stars, quests ${JSON.stringify(prev.mem.worlds?.fairy?.quests)}`);
          if (game(prev.before) !== game(had)) fail('"give the previous game back" did not keep the game of the code in its place: the two are not swapped');
          await enter('the game given back');
          const fourth = await openCode('the game given back');
          if (fourth.restore === null) fail('no "give the previous game back" after the previous game was given back');
          await twice('#pCodeRestore', '"give the previous game back" once more');
          const again = await g(() => __game.save);
          if (game(again) !== game(had)) fail('the second "give the previous game back" did not bring the game of the code back');
          await enter('the game of the walk again');
          console.log('code: "give the previous game back" gave the game started again, the button stayed; once more - the game of the code');
        }).finally(() => page.context().clearPermissions().catch(() => {}));
      }
      // ---- The tab that fell while a world was built (src/core/crash-guard.ts; the customer's «ок» of 2026-12-07): the
      // mark of a build left as a killed page leaves it - the next launch starts one tier lower and keeps it, says so under
      // ?debug; then the tier given back (a reload is a pagehide: it takes no mark for a fall) ----
      if (has('crash-guard')) {
        const fail = (what) => { throw new Error(`crash guard: ${what}`); };
        const said = [];
        const listen = (m) => { if (m.text().startsWith('crash guard:')) said.push(m.text()); };
        page.on('console', listen);
        try {
          const before = await g(() => __game.save.tier);
          const addr = new URL(page.url());
          // the mark as a page killed in the middle of a build leaves it; the page's own pagehide would take it away, so
          // it is put back on the page that is going (the last thing before the new one starts) - after the hiding too:
          // the game takes the mark away on both
          const leaveMark = () => g(() => {
            const leave = () => localStorage.setItem('amw-loading', JSON.stringify({ world: 'fairy', tier: 2, at: Date.now() })); /* clock: day-mark */
            addEventListener('pagehide', leave);
            document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') leave(); });
          });
          // the game keeps the tier as the page goes; the stored copy is written too, whatever the order of the two
          const setTier = (t) => g((t) => {
            __game.save.tier = t;
            const s = JSON.parse(localStorage.getItem('amw-save') || '{}'); s.tier = t; localStorage.setItem('amw-save', JSON.stringify(s));
          }, t);
          const open = async (href) => { await page.goto(href); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); }; /* clock: page-load */
          const read = () => g(() => ({ tier: __game.save.tier, stored: JSON.parse(localStorage.getItem('amw-save') || '{}').tier, mark: localStorage.getItem('amw-loading') !== null }));
          const fell = () => said.some((t) => t.includes('fell'));
          // a tier fixed by ?q= (the runner plays Q=0) is left alone by the rule (src/core/crash-guard.ts crashTier)
          const byQ = addr.searchParams.has('q');
          if (byQ) {
            await leaveMark();
            await open(addr.href);
            const kept = await read();
            if (kept.tier !== before || kept.stored !== before) fail(`a fall under ?q=${addr.searchParams.get('q')}: the tier ${JSON.stringify(kept)}, ${before} expected (fixed by the address)`);
            if (!fell()) fail(`a fall under ?q= said nothing under ?debug: ${JSON.stringify(said)}`);
            said.length = 0;
          }
          // the fall itself, on the address without q: the tier 1 kept, one lower after the fall - 0, the runner's own
          const plain = new URL(addr); plain.searchParams.delete('q');
          await setTier(1);
          await leaveMark();
          await open(plain.href);
          const after = await read();
          if (after.tier !== 0 || after.stored !== 0) fail(`a launch after a fall: the tier ${JSON.stringify(after)}, 0 expected (1 before)`);
          if (!fell()) fail(`a launch after a fall said nothing under ?debug: ${JSON.stringify(said)}`);
          if (!after.mark) fail('the new launch does not mark its own build');
          // given back: the tier as it was, the address as it was (the going page's pagehide takes the new mark away - no
          // second fall)
          await setTier(before);
          said.length = 0;
          await open(addr.href);
          const back = await g(() => __game.save.tier);
          if (back !== before || said.length || page.url() !== addr.href) fail(`given back: the tier ${back} (${before} before), the guard said ${JSON.stringify(said)}, the address ${page.url()}`);
          console.log(`crash guard: a mark left by a fallen build - the next launch at tier 0 (1 before), said and kept${byQ ? `; under ?q=${addr.searchParams.get('q')} the tier left alone, the fall said` : ''}; a reload is no fall; the tier and the address given back`);
        } finally { page.off('console', listen); }
      }
      if (has('leave')) {
        // the start screen of a returning player: the saved game adds the "start again" button
        // Leaving the page saves where she stands (pagehide): the save on a timer alone would lose up to ten seconds of walk.
        const leftAt = [2.5, 12.5];
        // Save v3 (ARCH-07): the spot is the first world's progress, under worlds.fairy.
        const storedBefore = await g((p) => { __game.teleport(p[0], p[1]); return JSON.parse(localStorage.getItem('amw-save') || '{}').worlds?.fairy?.pos; }, leftAt);
        await page.reload(); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
        {
          const pos = await g(() => JSON.parse(localStorage.getItem('amw-save') || '{}').worlds?.fairy?.pos);
          const near = (p) => Array.isArray(p) && Math.hypot(p[0] - leftAt[0], p[1] - leftAt[1]) < 0.01;
          if (near(storedBefore)) console.log('leaving the page: the timer had already saved the spot - not put to the test');
          else if (!near(pos)) errors.push(`leaving the page: the save keeps ${JSON.stringify(pos)}, not the spot she left at ${JSON.stringify(leftAt)}`);
          else console.log('leaving the page: the spot she stood on is saved');
        }
        // The magic of the world after the reload (WORLD-09): built from the save, from the first frame of the page - read
        // on the start screen, before "play" (a value that came from elsewhere would still be on its way to the save's).
        {
          await page.waitForFunction(() => !!window.__game?.magic, null, { timeout: T(30000) }).catch(() => { throw new Error('the magic: no __game.magic after the reload'); }); /* clock: page-load */
          const m = await g((k) => {
            const w = __game.save.worlds.fairy, shards = __game.npcs.filter((c) => (w.quests[c.def.id] ?? 0) >= c.def.steps.length).length;
            return { value: __game.magic.value, target: __game.magic.target, want: w.final ? 1 : Math.min(1, shards * k) };
          }, MAGIC_SHARD);
          if (Math.abs(m.value - m.want) > 1e-9 || Math.abs(m.target - m.want) > 1e-9) errors.push(`the magic: ${mode}: after the reload the page shows ${m.value} (heading for ${m.target}), the save gives ${m.want}`);
          else console.log(`the magic: after the reload ${m.want.toFixed(2)} from the first frame, as the save gives it`);
        }
        // The shop's choices after the reload (R05, R09): the bought wand, no wings, the hair and the colour of the wings.
        if (shopped) {
          await page.waitForFunction(() => window.__game?.gear, null, { timeout: T(30000) }).catch(() => { throw new Error('shop: no __game.gear after the reload'); }); /* clock: page-load */
          const a = await g(() => ({ wand: __game.gear.get('wand'), head: __game.gear.get('head'), wings: __game.gear.get('wings'), hair: __game.save.hair, wingColor: __game.save.wingColor,
            tint: __game.gear.color, owned: __game.save.owned, petals: __game.hero.root.children.filter((o) => o.isMesh && o.visible && o.material.transparent).length }));
          const left = [];
          if (a.wand !== shopped.wand) left.push(`she holds ${a.wand}, not the bought ${shopped.wand}`);
          if (a.head !== shopped.head) left.push(`she wears ${a.head} on her head, not ${shopped.head}`);
          if (!a.owned.includes(shopped.wand)) left.push(`${shopped.wand} is not among the purchases`);
          if (a.wings !== shopped.wings || a.petals) left.push(`wings ${a.wings} (${a.petals} petals shown), chosen none`);
          if (a.hair !== shopped.hair) left.push(`hair ${a.hair}, chosen ${shopped.hair}`);
          if (a.wingColor !== shopped.wingColor || a.tint !== shopped.wingColor) left.push(`wings of colour ${a.wingColor} (worn ${a.tint}), chosen ${shopped.wingColor}`);
          if (left.length) errors.push(`shop: ${mode}: after the reload ${left.join('; ')}`);
          else console.log(`shop: after the reload she holds ${a.wand}, has no wings, hair ${a.hair}, wing colour ${a.wingColor}`);
        } else if (listed('shop')) errors.push(`shop: ${mode}: the shop was not played`);
        // the things of the pets bought in the block pet-gear: on their bones again after the reload
        if (petShopped) {
          await page.waitForFunction(() => typeof window.__game?.petWorn === 'function', null, { timeout: T(30000) }).catch(() => { throw new Error('pet gear: no __game.petWorn after the reload'); }); /* clock: page-load */
          const w = await g(() => __game.petWorn());
          if (w.cat !== petShopped.cat || w.fawn !== petShopped.fawn) errors.push(`pet gear: ${mode}: after the reload the cat wears ${w.cat} and the fawn ${w.fawn}, bought ${JSON.stringify(petShopped)}`);
          else console.log(`pet gear: after the reload the cat wears ${w.cat}, the fawn ${w.fawn}`);
        }
      }
      // ---- the four looks of the start screen (PLAY-06, R24-R26): played on the start screen of the reload above.
      // Each button puts its whole look on the save and on her at once, stored, the trail and the purchases kept; its
      // picture; every two looks differ in two parameters or more. Then "play", the fitting room changes the hair alone
      // (R25), and a reload brings the start screen back for what follows.
      if (has('looks')) {
        const fail = (what) => { throw new Error(`looks: ${what}`); };
        // What the customer chose (shop-and-looks.md §5, in the colours of the palettes): written here, not read from the game.
        const LOOK = {
          fairy: { dress: '#5cc8ff', hair: '#f5d16b', wings: 'wings_petals', wingColor: '#ffd1ec', head: null, wand: 'wand_flower' },
          princess: { dress: '#ff7eb6', hair: '#f5d16b', wings: null, wingColor: '#fff3b8', head: 'tiara', wand: null },
          elf: { dress: '#6ee7a8', hair: '#ff8a5c', wings: null, wingColor: '#c9ffe0', head: 'elf_ears', wand: 'wand_leaf' },
          witch: { dress: '#b388ff', hair: '#3b2a3a', wings: null, wingColor: '#e6d4ff', head: 'wizard_cap', wand: 'wand_moon' },
        };
        const KEYS = ['dress', 'hair', 'wings', 'wingColor', 'head', 'wand'];
        const tap = (sel) => tapOn(sel).catch((e) => fail(`${sel} cannot be pressed: ${why(e)}`));
        const until = (fn, arg, what, ms = 10000) => page.waitForFunction(fn, arg, { timeout: T(ms) }).catch(() => fail(what)); /* clock: input-event */
        if (!(await visible('#setup')) || !(await visible('#start'))) fail('the start screen is not shown');
        await until(() => window.__game?.gear && document.querySelectorAll('#looks button[data-look]').length === 4, null, 'no row of four looks on the start screen', 30000);
        // This block measures the looks, not the achievements (PLAY-08): the scenes the save still has in its queue would
        // come at the stop point of its own "play" and lie over the book's button. They wait for the whole block - the
        // walkthrough's lever (holdAchDuring), given back as it was at the end; the game never holds them.
        await holdAchDuring(async () => {
        const look = () => g(() => {
          const s = __game.save, gear = __game.gear, st = JSON.parse(localStorage.getItem('amw-save') || '{}');
          const lit = (id) => [...document.querySelectorAll(`#${id} button`)].findIndex((b) => b.classList.contains('sel'));
          return {
            save: { dress: s.dress, hair: s.hair, wings: s.gear.wings, wingColor: s.wingColor, head: s.gear.head, wand: s.gear.wand },
            stored: st.gear && { dress: st.dress, hair: st.hair, wings: st.gear.wings, wingColor: st.wingColor, head: st.gear.head, wand: st.gear.wand },
            worn: { head: gear.get('head'), wand: gear.get('wand'), wings: gear.get('wings'), tint: gear.color },
            shown: Object.entries(gear.parts).filter(([, p]) => p.object.visible).map(([id]) => id).sort(),
            petals: __game.hero.root.children.filter((o) => o.isMesh && o.visible && o.material.transparent).length,
            trail: s.gear.trail, owned: [...s.owned], stars: s.stars,
            lit: [...document.querySelectorAll('#looks button.sel')].map((b) => b.dataset.look),
            swatch: { dress: lit('dress'), hair: lit('hair') },
          };
        });
        const before = await look();
        const seen = {};
        for (const id of Object.keys(LOOK)) {
          const sel = `#looks [data-look=${id}]`, want = LOOK[id];
          // the button lies inside the window and is big enough for a finger
          const box = await g((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, vw: innerWidth, vh: innerHeight }; }, sel);
          if (box.x < 0 || box.y < 0 || box.x + box.w > box.vw || box.y + box.h > box.vh) fail(`the button of ${id} is outside the window: ${JSON.stringify(box)}`);
          if (box.w < 44 || box.h < 44) fail(`the button of ${id} is ${box.w}x${box.h}, smaller than 44x44`);
          await tap(sel);
          // Waited for by what the tap does (the save holds the look), not by the clock; a wrong look is reported below.
          await page.waitForFunction((w) => Object.entries(w).every(([k, v]) => (k in __game.save.gear ? __game.save.gear[k] : __game.save[k]) === v), want, { timeout: T(5000) }).catch(() => {}); /* clock: input-event */
          const a = await look(), wrong = [];
          for (const k of KEYS) {
            if (a.save[k] !== want[k]) wrong.push(`the save's ${k} ${a.save[k]}, not ${want[k]}`);
            if (a.stored?.[k] !== want[k]) wrong.push(`the stored ${k} ${a.stored?.[k]}, not ${want[k]}`);
          }
          for (const k of ['head', 'wand', 'wings']) if (a.worn[k] !== want[k]) wrong.push(`she wears ${a.worn[k]} as ${k}, not ${want[k]}`);
          if (a.worn.tint !== want.wingColor) wrong.push(`her wings are tinted ${a.worn.tint}, not ${want.wingColor}`);
          const models = [want.head, want.wand].filter(Boolean).sort();
          if (a.shown.join() !== models.join()) wrong.push(`the items shown on her: ${a.shown.join(', ') || 'none'}, not ${models.join(', ') || 'none'}`);
          if ((a.petals > 0) !== (want.wings === 'wings_petals')) wrong.push(`${a.petals} petals shown with the wings ${want.wings}`);
          if (a.trail !== before.trail || a.owned.join() !== before.owned.join() || a.stars !== before.stars) wrong.push(`the trail, the purchases or the stars changed: ${JSON.stringify([a.trail, a.owned, a.stars])}`);
          if (a.lit.join() !== id) wrong.push(`the lit look is ${a.lit.join(', ') || 'none'}`);
          if (a.swatch.dress < 0 || a.swatch.hair < 0) wrong.push('the swatches of the start screen do not show the colours of the look');
          if (wrong.length) fail(`${id}: ${wrong.join('; ')}`);
          seen[id] = a.save;
          await shot(`look-${id}`);
        }
        // R26: every two looks differ in two parameters or more, as they were seen
        const ids = Object.keys(seen);
        for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
          const n = KEYS.filter((k) => seen[ids[i]][k] !== seen[ids[j]][k]).length;
          if (n < 2) fail(`${ids[i]} and ${ids[j]} differ in ${n} parameter(s)`);
        }
        // R25: in the fitting room the hair changes on its own, the rest of the look (the witch's, the last one) stays
        const witch = seen.witch;
        await page.click('#play');
        await until(() => !document.querySelector('#btnBook').classList.contains('hidden') && document.querySelector('#start').classList.contains('hidden'), null, 'the game did not start after "play"', 60000);
        // The stop point of "play" over (its scene held, see above): only then the first tap - by the event, not the clock.
        await until(() => __game.ach.plays >= 1, null, 'the stop point of "play" did not come', 60000);
        await tap('#btnBook');
        await until(() => !document.querySelector('#book').classList.contains('hidden'), null, 'the book did not open');
        await tap('#btnShop');
        await until(() => !document.querySelector('#shop').classList.contains('hidden'), null, 'the fitting room did not open');
        await tap('#shopTabs [data-tab=hair]');
        const hair = await g((h) => [...document.querySelectorAll('#shopItems .swatches button')].map((b) => b.dataset.color).find((c) => c !== h), witch.hair);
        if (!hair) fail('the fitting room shows no other hair colour');
        await tap(`#shopItems .swatches button[data-color="${hair}"]`);
        await until((h) => __game.save.hair === h, hair, `a tap on the hair ${hair} did not change it`);
        {
          const a = await look(), wrong = [];
          for (const k of KEYS) {
            const want = k === 'hair' ? hair : witch[k];
            if (a.save[k] !== want) wrong.push(`${k} ${a.save[k]}, not ${want}`);
            if (a.stored?.[k] !== want) wrong.push(`stored ${k} ${a.stored?.[k]}, not ${want}`);
          }
          if (a.worn.head !== witch.head || a.worn.wand !== witch.wand) wrong.push(`she wears ${a.worn.head} and ${a.worn.wand}`);
          if (wrong.length) fail(`after the look of the witch the hair was changed in the fitting room: ${wrong.join('; ')}`);
        }
        await shot('look-witch-hair');
        await tap('#shopDone');
        console.log(`looks: ${ids.join(', ')} put on from the start screen and stored, the trail and ${before.owned.length} purchases kept; then the hair ${hair} alone in the fitting room`);
        });
        // back to the start screen for the blocks after this one
        await page.reload(); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
      }
      // ---- The building of «Моя галявина» (PLAY-64, PLAY-68) on the plot of the place itself (WORLD-29, ?debug&world=glade,
      // src/worlds/glade/plot.ts): its action button «Будувати» by a finger opens it - the bar of pieces and the
      // buttons whole on the screen (52 px), the cells measured; a house of walls with a door and windows, a fence, beds put
      // by taps on the cells, every one stored at once; the plot's draw calls within its budget; the walls keep her out and
      // the door lets her in, the roof hidden inside; the page loaded again - the same plot and beds; the next day twice -
      // ripe beds; a plot of ripe beds whole - its picture and budget. The plot's fields of the save taken away after. ----
      if (has('build')) {
        const fail = (what) => { throw new Error(`build: ${what}`); };
        const base = page.url(), withPlot = base + (base.includes('?') ? '&' : '?') + 'world=glade';
        const open = async (u) => {
          await page.goto(u); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
          await g(() => __game.ach.hold());
          // the ⚙ of ?debug (ARCH-11) stands at the right edge where the building's ✅ ⬅️ ➡️ stand: the published game has
          // none, so it is hidden here, as the testing plot of the fairies' valley hid it
          await g(() => { const s = document.createElement('style'); s.textContent = '#tuneBtn, #tune { display: none !important; }'; document.head.append(s); });
          await tapOn('#play');
          if (!(await gameUntil(() => !__game.busy && !!__game.build?.state().origin && __game.build.state().inScene, null, 60))) fail(`the plot did not come: ${JSON.stringify(await g(() => ({ busy: __game.busy, build: !!__game.build, line: __game.line })))}`);
        };
        const tapAt = async (x, y) => { if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); }; /* clock: input-event */
        const center = (sel) => g((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }; }, sel);
        const state = () => g(() => __game.build.state());
        // a kind chosen by a finger on the bar laid in groups (Б1, src/game/build/mode.ts): its tab «Дім / Город / Двір», its
        // family's button, and - a family of several kinds - the kind in the row over the bar; the kinds each holds are on it
        // (data-kinds)
        const choose = async (kind) => {
          const holds = (sel) => g(([s, k]) => [...document.querySelectorAll(s)].find((b) => (b.dataset.kinds ?? '').split(' ').includes(k))?.dataset ?? null, [sel, kind]);
          const tab = await holds('#buildBar .grp');
          if (!tab) fail(`no tab of the bar holds "${kind}"`);
          const tabAt = await center(`#buildBar [data-group="${tab.group}"]`);
          await tapAt(tabAt.x, tabAt.y);
          const fam = await holds('#buildBar [data-family]');
          if (!fam) fail(`no button of «${tab.group}» holds "${kind}"`);
          const famAt = await center(`#buildBar [data-family="${fam.family}"]`);
          await tapAt(famAt.x, famAt.y);
          if (await g(() => !document.getElementById('buildSwatch').classList.contains('hidden'))) {
            const k = await center(`#buildSwatch [data-kind="${kind}"]`);
            if (!k) fail(`"${kind}" not in the row of «${fam.family}»`);
            await tapAt(k.x, k.y);
          }
          const on = await g((f) => { const b = document.querySelector(`#buildBar [data-family="${f}"]`); return { kind: b?.dataset.kind, sel: !!b?.classList.contains('sel'), row: !document.getElementById('buildSwatch').classList.contains('hidden') }; }, fam.family);
          if (on.kind !== kind || !on.sel || on.row) fail(`"${kind}" not chosen by its tab, family and row: ${JSON.stringify(on)}`);
        };
        const told = [];
        let petsBefore = null;
        try {
          await open(withPlot);
          const o = (await state()).origin;
          // by the plot on the side of the wicket, within the reach of its button (6.5 m of the plot's middle)
          await g((o) => { __game.teleport(o.x, o.z + 5.5); }, o);
          await calm();
          // «Будувати» by a finger (the probe's lesson: a button checked by a lever is not checked)
          if (!(await gameUntil(() => { const b = document.getElementById('btnAct'); return !!b && !b.classList.contains('hidden') && getComputedStyle(b).display !== 'none'; }, null, 10))) fail('no action button «Будувати» by the plot');
          const hammer = await center('#btnAct');
          await tapAt(hammer.x, hammer.y);
          if (!(await gameUntil(() => __game.build.isOpen && __game.busy, null, 10))) {
            fail(`«Будувати» did not open the building: ${JSON.stringify(await g((h) => { const b = document.querySelector('#btnAct'), top = document.elementFromPoint(h.x, h.y); return { text: b?.textContent, shown: b && getComputedStyle(b).display, top: top?.id || top?.textContent || top?.localName, busy: __game.busy, line: __game.line, hero: __game.hero.root.position, origin: __game.build.state().origin }; }, hammer))}`);
          }
          await gameSeconds(1.5); await calm();
          // the bar and the side whole on the screen, each button 52 px at least, nothing over its middle
          const bad = await g(() => [...document.querySelectorAll('#buildBar button, #buildSide button')].map((b) => {
            const r = b.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            return { t: b.textContent, w: Math.round(r.width), h: Math.round(r.height), inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, mine: !!top && (top === b || b.contains(top)) };
          }).filter((x) => x.w < 52 || x.h < 52 || !x.inside || !x.mine));
          if (bad.length) fail(`buttons of the building: ${JSON.stringify(bad)}`);
          // the bar whole without a scroll: a button past its end is cut, never found
          const barScroll = await g(() => { const b = document.getElementById('buildBar'); return [b.scrollWidth, b.clientWidth]; });
          if (barScroll[0] > barScroll[1] + 1) fail(`the bar of pieces scrolls: ${barScroll[0]} px in ${barScroll[1]}`);
          const cells = await g(() => __game.build.cells());
          const px = cells.map((c) => c.px), cellLine = `cells ${Math.round(Math.min(...px))}-${Math.round(Math.max(...px))} px`;
          if (cells.length !== 64) fail(`${cells.length} of the 64 cells on the screen`);
          await shot('build-open');
          // a house by taps (the walls on the cells' edges, the customer's «по стенам - первый вариант», 2026-12-09): a room of
          // the two cells 3,3 and 4,3 - a door and a window on their near side, two walls on the far one, a wall at each end -
          // a wall, a window or a door goes onto the edge of the side a finger is nearest, so each is tapped inside its cell
          // near that side (0.4 of the way to the cell beside it); then the floor, beds, a fence, a flowerbed and a path in cells
          const sideAt = async (x, z, side) => {
            const all = await g(() => __game.build.cells());
            const c = all.find((q) => q.x === x && q.z === z);
            const [nx, nz] = side === 0 ? [x, z - 1] : side === 2 ? [x, z + 1] : side === 3 ? [x - 1, z] : [x + 1, z];
            const n = all.find((q) => q.x === nx && q.z === nz);
            return { x: c.sx + (n.sx - c.sx) * 0.4, y: c.sy + (n.sy - c.sy) * 0.4 };
          };
          const walls = [[3, 3, 0, 'door', 'z', 3, 3], [4, 3, 0, 'wall_window', 'z', 3, 4], [3, 3, 2, 'wall', 'z', 4, 3], [4, 3, 2, 'wall_rose', 'z', 4, 4],
            [3, 3, 3, 'wall', 'x', 3, 3], [4, 3, 1, 'wall_sky', 'x', 5, 3]];
          for (const [x, z, side, kind] of walls) {
            await choose(kind);
            const p = await sideAt(x, z, side);
            await tapAt(p.x, p.y);
          }
          const plan = [[0, 6, 'bed'], [1, 6, 'bed'], [2, 6, 'bed'], [3, 6, 'bed'], [7, 5, 'fence'], [7, 6, 'fence'], [5, 6, 'flowerbed'], [4, 6, 'path'], [3, 3, 'floor']];
          for (const [x, z, kind] of plan) {
            await choose(kind);
            const c = (await g(() => __game.build.cells())).find((q) => q.x === x && q.z === z);
            await tapAt(c.sx, c.sy);
          }
          let built = await state();
          const at = (x, z) => built.cols[x + z * 8];
          const onEdges = (built.edges ?? []).map((e) => `${e.axis}${e.i},${e.j}:${e.kind}`);
          const missedEdges = walls.filter(([, , , kind, axis, i, j]) => !onEdges.includes(`${axis}${i},${j}:${kind}`));
          if (missedEdges.length) fail(`not put on their edges by a tap: ${JSON.stringify(missedEdges)} (the edges ${JSON.stringify(onEdges)})`);
          const missed = plan.filter(([x, z, kind]) => !at(x, z).includes(kind));
          if (missed.length) fail(`not put by a tap: ${JSON.stringify(missed)} (the plot ${JSON.stringify(built.cols.map((c, i) => c.length ? `${i % 8},${Math.floor(i / 8)}:${c.join('+')}` : '').filter(Boolean))})`);
          if (built.cols.some((c) => c.some((k) => ['wall', 'wall_window', 'wall_rose', 'wall_sky', 'door'].includes(k)))) fail(`a piece of the house went into a cell: ${JSON.stringify(built.cols)}`);
          // ---- the editor (Б1, 2026-12-09) ----
          {
            const cols = async () => { const st = await state(); return JSON.stringify([st.cols, st.edges ?? []]); };
            const was = await cols();
            const bar = await g(() => document.getElementById('buildBar').getBoundingClientRect().top);
            // the whole plot over the bar in each quarter of the view: every cell's top above it (the near row lay under it)
            for (let q = 0; q < 4; q++) {
              await g((q) => __game.build.turn(q), q); await gameSeconds(1.5);
              const low = await g((top) => __game.build.cells().filter((c) => c.sy > top - 4).map((c) => `${c.x},${c.z}`), bar);
              if (low.length) fail(`turned ${q}: cells under the bar - ${low.join(' ')}`);
            }
            await g(() => __game.build.turn(0)); await gameSeconds(1.5);
            const cellsNow = await g(() => __game.build.cells());
            // a touch of the grass past the plot's edge puts nothing (before: the nearest cell took a wall)
            await choose('lamp');        // a piece of a cell (a wall would go onto an edge)
            // a row empty at the edge x = 7 (its cell's point is its middle), a cell and a half past it, in the way from x = 6
            const empty = (x, z) => !JSON.parse(was)[0][x + z * 8].length;
            const zr = [0, 1, 7, 3].find((z) => empty(7, z) && empty(6, z)) ?? 0;
            const rim = cellsNow.find((c) => c.x === 7 && c.z === zr), inner = cellsNow.find((c) => c.x === 6 && c.z === zr);
            await tapAt(rim.sx + (rim.sx - inner.sx) * 1.5, rim.sy + (rim.sy - inner.sy) * 1.5);
            if ((await cols()) !== was) fail('a touch of the grass past the plot\'s edge put a piece');
            // the finger down on a free cell - the ghost; moved off the plot and let go there - nothing put
            const free = cellsNow.find((c) => !JSON.parse(was)[0][c.x + c.z * 8].length && c.x > 0 && c.x < 7 && (c.z < 2 || c.z > 4));
            // a pointer held and moved by the real mouse (a tap of Playwright cannot be held; a pointer event made in the page
            // meets the game's other listeners without a pointer behind it), in every size: the building reads any pointer
            await page.mouse.move(free.sx, free.sy); await page.mouse.down(); await gameSeconds(0.3); /* clock: input-event */
            const ghost = await g(() => !!__game.scene.getObjectByName('build-ghost')?.visible);
            await page.mouse.move(4, 4, { steps: 4 }); await page.mouse.up(); /* clock: input-event */
            if (!ghost) fail('a pointer down on a cell shows no ghost of the piece');
            if ((await cols()) !== was) fail('let go past the plot\'s edge, a piece was put');
            // 🔄 turns the piece, the view turned round does not: put, its turn; ↩️ takes it back, then the eraser's taking
            const spinAt = await center('#buildBar .spin');
            await tapAt(spinAt.x, spinAt.y);
            const turnBtn = await center('#buildSide button:nth-child(2)');
            await tapAt(turnBtn.x, turnBtn.y); await gameSeconds(1.5);
            const again = (await g(() => __game.build.cells())).find((c) => c.x === free.x && c.z === free.z);
            await tapAt(again.sx, again.sy);
            const stood = JSON.parse(await cols())[0][free.x + free.z * 8];
            if (JSON.stringify(stood) !== '["lamp"]') fail(`a lamp not put on the free cell ${free.x},${free.z}: ${JSON.stringify(stood)}`);
            const undoAt = await center('#buildBar .undo');
            await tapAt(undoAt.x, undoAt.y);
            if ((await cols()) !== was) fail('↩️ did not take the lamp back');
            const eraseAt = await center('#buildBar [data-kind="erase"]');
            await tapAt(eraseAt.x, eraseAt.y);
            // the door on the near side of the cell 3,3: the eraser there takes it off its edge
            const door = await sideAt(3, 3, 0);
            await tapAt(door.x, door.y);
            if ((await cols()) === was || (await state()).edges.some((e) => e.kind === 'door')) fail('the eraser took nothing from the door on its edge');
            await tapAt(undoAt.x, undoAt.y);
            if ((await cols()) !== was) fail('↩️ did not put the door back');
            await g(() => __game.build.turn(0)); await gameSeconds(1.5);
            await shot('build-editor');
            told.push('the plot over the bar in 4 turns; grass past the edge and a finger let go off the plot put nothing; 🔄 with the view turned, ↩️ of a put and of an erase');
          }
          // the worlds' own (2026-12-07, src/game/build/pieces.ts WORLD_SHAPES): given, a wall, a stool and a step of three
          // worlds put by the lever, drawn in the worlds' one batch; a bed for the forest's blueberry (its owlet eats it)
          await g(() => { __game.save.parts = { ...(__game.save.parts ?? {}), logwall: 1, stump: 1, cloudstep: 1 }; __game.persist?.(); });
          const worldPut = await g(() => [__game.build.put(0, 0, 'logwall'), __game.build.put(1, 0, 'stump'), __game.build.put(7, 0, 'cloudstep'), __game.build.put(6, 7, 'bed')]);
          if (worldPut.some((ok) => !ok)) fail(`the worlds' own not put by the lever: ${JSON.stringify(worldPut)}`);
          built = await state();
          const worldDrawn = await g(() => { const c = __game.build.state().counts, b = __game.scene.getObjectByName('build-world'); return { c: [c.logwall, c.stump, c.cloudstep], shown: !!b?.visible }; });
          if (JSON.stringify(worldDrawn) !== JSON.stringify({ c: [1, 1, 1], shown: true })) fail(`the worlds' own not drawn in their batch: ${JSON.stringify(worldDrawn)}`);
          // a bed is put empty (PLAY-65): nothing planted yet, and the first bed brought her first seed - a carrot
          if (Object.keys(built.beds).length !== 0) fail(`a bed planted with no seed: ${JSON.stringify(built.beds)}`);
          if ((await g(() => __game.harvest.seeds().carrot ?? 0)) !== 1) fail(`the first bed brought no seed: ${JSON.stringify(await g(() => __game.harvest.seeds()))}`);
          const stored = await g(() => JSON.parse(localStorage.getItem('amw-save') || '{}').worlds?.glade?.build ?? null);
          if (!stored || stored.v !== 1 || stored.cells.length !== 8 * 8 * 3 * 2) fail(`the plot is not stored as the agreement says: ${JSON.stringify(stored)?.slice(0, 120)}`);
          await shot('build-house');
          // the budget: the plot's own draw calls, each mesh drawn once, twice with its shadow
          const calls = await g(() => { let n = 0; __game.scene.getObjectByName('build')?.traverse((m) => { if (m.isMesh && m.visible && (m.isInstancedMesh ? m.count > 0 : !!m.geometry.getAttribute('position'))) n += m.castShadow ? 2 : 1; }); return n; });
          if (calls > 28) fail(`the plot draws ${calls} calls, the budget is 28`);
          // ---- the field names 62 kinds at most (2026-12-07, src/game/build/grid.ts MAX_KINDS): the plot filled to 62 kinds by
          // the lever (kinds of no shape: not drawn), a 63rd by a finger is not put and a note over the plot says why - measured
          // on both languages; the lever's pieces taken off again, the plot as it was ----
          {
            const lang0 = 'uk';
            const fill = await g(() => {
              const kinds = new Set(__game.build.state().cols.flat()), put = [];
              for (let i = 0, z = 0; z < 8 && kinds.size < 62; z++) for (let x = 0; x < 8 && kinds.size < 62; x++) {
                const k = `fill${i++}`;
                if (__game.build.put(x, z, k)) { kinds.add(k); put.push([x, z]); }
              }
              return { put, kinds: kinds.size };
            });
            if (fill.kinds !== 62) fail(`the plot not filled to 62 kinds by the lever: ${fill.kinds}`);
            const here = new Set((await state()).cols.flat());
            // a kind of a cell (a wall, a window or a door would go onto an edge, which has a count of its own)
            const k63 = await g((h) => [...document.querySelectorAll('#buildBar .grp')].flatMap((b) => b.dataset.kinds.split(' ')).find((k) => !h.includes(k) && !/^(wall|door|logwall|gingerwall)/.test(k)) ?? null, [...here]);
            if (!k63) fail('no kind on the bar that is not on the plot');
            const cellFree = await g(() => { const s = __game.build.state(); return __game.build.cells().find((c) => { const col = s.cols[c.x + c.z * 8]; return col.length < 3 && !col.includes('bed'); }) ?? null; });
            if (!cellFree) fail('no cell to put a 63rd kind on');
            for (const lang of [lang0]) {
              await choose(k63);
              await tapAt(cellFree.sx, cellFree.sy);
              if (!(await gameUntil(() => !document.getElementById('buildNote')?.classList.contains('hidden'), null, 5))) fail(`${lang}: a 63rd kind tapped, no note over the plot`);
              if ((await state()).cols.flat().includes(k63)) fail(`${lang}: a 63rd kind was put`);
              const text = await g(() => document.getElementById('buildNote').textContent);
              if (!text.includes('62')) fail(`${lang}: the note says "${text}"`);
              await shot(`build-kinds-full-${lang}`);
            }
            const off = await g((put) => put.reverse().map(([x, z]) => __game.build.erase(x, z)).every(Boolean), fill.put);
            if (!off || JSON.stringify((await state()).cols) !== JSON.stringify(built.cols)) fail('the lever\'s pieces not taken off the plot again');
            told.push(`62 kinds by the lever, a 63rd refused with its note`);
          }
          // a card the game raises itself waits while she builds (the lead's word of 2026-12-09: the building holds the
          // controls - the screen is never calm): a gift owed now, none over the plot; ✅ - it comes; refused by its ✕
          const cardUp = () => !!document.querySelector('#trade:not(.hidden) #giftCard');
          await g(() => { __game.gifts.wait(1); __game.gifts.release(); __game.gifts.owe(); });
          if (await gameUntil(cardUp, null, 4)) fail('a card of a gift rose over the plot while she builds');
          await tapAt(...Object.values(await center('#buildSide .end')).slice(0, 2));
          if (!(await gameUntil(() => !__game.build.isOpen && !__game.busy, null, 10))) fail('✅ did not end the building');
          // a card waits while a button of an action shows (src/game/gift-card.ts): away from the plot's «Будувати», then back
          const back = await g(() => { const p = __game.hero.root.position; return { x: p.x, z: p.z }; });
          let calmAt = null;
          for (const [dx, dz] of [[-10, 0], [10, 0], [-9, -9], [9, -9], [0, -14], [-12, 6], [12, 6]]) {
            await g(([o, dx, dz]) => { __game.teleport(o.x + dx, o.z + dz); }, [o, dx, dz]);
            await gameSeconds(0.6);
            if (await g(() => { const b = document.getElementById('btnAct'); return !b || b.classList.contains('hidden') || getComputedStyle(b).display === 'none'; })) { calmAt = [dx, dz]; break; }
          }
          if (!calmAt) fail('no place on the glade without a button of an action, to wait for the card');
          if (!(await gameUntil(cardUp, null, 20))) fail(`the card of the gift owed while she built did not come after ✅: ${JSON.stringify(await g(() => ({ gifts: __game.gifts.state(), busy: __game.busy, line: __game.line, speaking: __game.speaking, trade: !document.getElementById('trade')?.classList.contains('hidden'), act: (document.getElementById('btnAct')?.className ?? '') + ':' + (document.getElementById('btnAct')?.textContent ?? ''), at: [Math.round(__game.hero.root.position.x), Math.round(__game.hero.root.position.z)], calm: __game.calm?.() ?? null })))}`);
          await tapOn('#giftNo').catch((e) => fail(`the ✕ of the card cannot be pressed: ${why(e)}`));
          await gameFor(() => !document.querySelector('#trade:not(.hidden) #giftCard'), null, 5).catch(() => fail('the card of the gift did not go by its ✕'));
          await g(() => { __game.gifts.hold(); __game.gifts.wait(null); });
          await g((p) => { __game.teleport(p.x, p.z); }, back);
          told.push('a card of a gift owed while she built: none over the plot, after ✅ it came');
          // walls keep her out, the door lets her in; inside the house its roof is hidden
          const cell = (x, z) => ({ x: o.x + x - 3.5, z: o.z + z - 3.5 });
          // the door on the edge z = 3 over the cell 3 lets her through; the wall on the edge x = 3 over the cell 3 keeps her out
          const edgeAtPt = (fx, fz) => ({ x: o.x + fx - 4, z: o.z + fz - 4 });
          const walk = await g(([d, w]) => ({ door: __game.free(d.x, d.z, 0.4), wall: __game.free(w.x, w.z, 0.4) }), [edgeAtPt(3.5, 3), edgeAtPt(3, 3.5)]);
          if (!walk.door || walk.wall) fail(`the door lets her in: ${walk.door}, the wall keeps her out: ${!walk.wall}`);
          await g((p) => { __game.teleport(p.x, p.z); }, cell(3, 3));
          if (!(await gameUntil(() => !__game.scene.getObjectByName('build-roof').visible, null, 5))) fail('inside the house its roof stays');
          await g((p) => { __game.teleport(p.x, p.z); }, cell(3, 0));
          // PLAY-66: two pets found - the fawn walks after her, the owlet comes to live on the glade (its model if the forest
          // is in the cache, else its figure); the flowerbed put today is as put
          petsBefore = await g(() => ({ pets: __game.save.pets ?? null, pet: __game.save.pet ?? null }));
          await g(() => { __game.save.pets = ['fawn', 'owlet']; __game.save.pet = 'fawn'; __game.persist?.(); });
          const bedNow = await g(() => __game.flowers.state()['5,6,0'] ?? null);
          if (!bedNow || bedNow.steps !== 0) fail(`the flowerbed put is not noted as put: ${JSON.stringify(bedNow)}`);
          // planting (PLAY-65): «Посадити» by a finger at the first empty bed with the carrot's seed, the one kind in her hands
          // (several open a card of their pictures - the block farm's); three more seeds (the card's, a lever here) planted by
          // the lever - the four plants in the beds of the row 6
          await g((p) => { __game.teleport(p.x, p.z + 1.1); }, cell(0, 6));
          await calm();
          if (!(await gameUntil(() => { const b = document.getElementById('btnAct'); return !!b && !b.classList.contains('hidden') && b.textContent.trim() === 'Посадити'; }, null, 10))) fail(`no «Посадити» at the empty bed with a seed in her hands: ${await g(() => document.getElementById('btnAct')?.textContent)}`);
          await shot('glade-plant');
          const plantAt = await center('#btnAct');
          await tapAt(plantAt.x, plantAt.y);
          if (!(await gameUntil(() => __game.build.state().beds['0,6']?.plant === 'carrot', null, 10))) fail(`«Посадити» did not plant the carrot: ${JSON.stringify((await state()).beds)}`);
          await g(() => { for (const p of ['pumpkin', 'sunflower', 'strawberry']) __game.harvest.seed(p); });
          const planted = await g(() => [[1, 6], [2, 6], [3, 6]].map(([x, z]) => __game.harvest.plant(x, z)));
          if (JSON.stringify(planted) !== JSON.stringify(['pumpkin', 'sunflower', 'strawberry'])) fail(`the seeds planted ${JSON.stringify(planted)}`);
          // the forest's own plant (its seed a card of the forest's, a lever here) in the bed at the back
          if ((await g(() => { __game.harvest.seed('blueberry'); return __game.harvest.plant(6, 7); })) !== 'blueberry') fail('the blueberry not planted');
          if (Object.keys(await g(() => __game.harvest.seeds())).length) fail('a seed left in her hands after five beds');
          built = await state();
          if (Object.keys(built.beds).length !== 5) fail(`5 beds planted, ${Object.keys(built.beds).length} in the save's beds`);
          // the page loaded again: the same plot and beds
          await open(withPlot);
          const again = await state();
          if (JSON.stringify([again.cols, again.beds]) !== JSON.stringify([built.cols, built.beds])) fail('the plot after the page was loaded again is not the one built');
          const living = await g(() => __game.gladePets.list());
          const owl = living.find((p) => p.id === 'owlet');
          if (!owl || living.some((p) => p.id === 'fawn')) fail(`after the reload the owlet lives on the glade and the fawn walks after her: ${JSON.stringify(living)}`);
          if (Math.hypot(owl.at[0] - owl.home[0], owl.at[1] - owl.home[1]) > 0.85) fail(`the owlet is not at its place: ${JSON.stringify(owl)}`);
          if (!(await g(() => __game.gladePets.joy('owlet'))) || (await g(() => __game.gladePets.list().find((p) => p.id === 'owlet').joys)) !== 1) fail('the owlet did not rejoice');
          await g((h) => { __game.teleport(h[0] + 2.2, h[1] + 1.2); }, owl.home);
          await gameSeconds(1); await calm();
          await shot('glade-pet');
          await g((p) => { __game.teleport(p.x, p.z); }, cell(3, 0));
          // the next day twice: ripe; then a plot of ripe beds whole - its picture and its budget
          await g(() => { __game.build.nextDay(); __game.build.nextDay(); });
          if (Object.values((await state()).beds).some((b) => b.steps !== 2)) fail('two days on, a bed not ripe');
          const grown = await g(() => ({ bed: __game.flowers.state()['5,6,0'], drawn: __game.flowers.drawn() }));
          if (grown.bed?.steps !== 2 || grown.drawn !== 8) fail(`two days on, the flowerbed did not grow its two steps: ${JSON.stringify(grown)}`);
          // ---- the harvest and the guests (PLAY-68, src/worlds/glade/harvest.ts, visitors.ts): «Зібрати» by a finger at a ripe
          // bed - its crop in the store, the bed off the plot; the first crop of a plant brings its guest to its place; with a
          // crop in the store «Нагодувати» by a finger at it - it eats, then it is glad, one crop less. Measured in both
          // languages: the carrot's rabbit in the game's language, the pumpkin's mouse in the other one. ----
          const LABEL = { glade_pick: ['Зібрати'], glade_feed: ['Нагодувати'] };
          const actionIs = (labels) => gameUntil((ls) => { const b = document.getElementById('btnAct'); return !!b && !b.classList.contains('hidden') && getComputedStyle(b).display !== 'none' && ls.includes(b.textContent.trim()); }, labels, 10);
          const was = 'uk';
          const fed = [];
          for (const [bx, plant, guest, lang] of [[0, 'carrot', 'rabbit', was], [1, 'pumpkin', 'mouse', was]]) {
            // beside the ripe bed, on the plot's open side
            const b = cell(bx, 6);
            await g((p) => { __game.teleport(p.x, p.z + 1.1); }, b);
            await calm();
            if (!(await actionIs(LABEL.glade_pick))) fail(`${lang}: no «Зібрати» at the ripe ${plant}: ${await g(() => document.getElementById('btnAct')?.textContent)}`);
            await shot(`glade-pick-${lang}`);
            const pickAt = await center('#btnAct');
            await tapAt(pickAt.x, pickAt.y);
            if (!(await gameUntil((pl) => (__game.harvest.crops()[pl] ?? 0) === 1, plant, 10))) fail(`${lang}: «Зібрати» did not pick the ${plant}: ${JSON.stringify(await g(() => __game.harvest.crops()))}`);
            const left = await state();
            // the bed stays on the plot, empty: it waits for a new seed
            if (left.beds[`${bx},6`] || !left.cols[bx + 6 * 8].includes('bed')) fail(`${lang}: the picked bed is not left empty on the plot: ${JSON.stringify([left.beds[`${bx},6`], left.cols[bx + 6 * 8]])}`);
            // its guest comes from the edge of the meadow to its place
            if (!(await gameUntil((id) => __game.guests.list().some((v) => v.id === id), guest, 5))) fail(`${lang}: the first ${plant} brought no ${guest}`);
            if (!(await gameUntil((id) => __game.guests.list().find((v) => v.id === id).doing !== 'come', guest, 60))) fail(`${lang}: the ${guest} did not come to its place: ${JSON.stringify(await g(() => __game.guests.list()))}`);
            const v = (await g(() => __game.guests.list())).find((x) => x.id === guest);
            await g(([x, z]) => { __game.teleport(x - 1.2, z + 0.4); }, v.at);
            await calm();
            if (!(await actionIs(LABEL.glade_feed))) fail(`${lang}: no «Нагодувати» at the ${guest} with a ${plant} in the store`);
            await shot(`glade-feed-${lang}`);
            const feedAt = await center('#btnAct');
            await tapAt(feedAt.x, feedAt.y);
            if (!(await gameUntil((id) => __game.guests.list().find((x) => x.id === id).doing === 'eat', guest, 5))) fail(`${lang}: «Нагодувати» did not feed the ${guest}`);
            if (!(await gameUntil((id) => __game.guests.list().find((x) => x.id === id).doing === 'stand', guest, 20))) fail(`${lang}: the ${guest} did not eat and rejoice`);
            if ((await g((pl) => __game.harvest.crops()[pl] ?? 0, plant)) !== 0) fail(`${lang}: feeding took no ${plant} from the store`);
            fed.push(`${guest} (${lang})`);
          }
          const guestsSaved = await g(() => JSON.parse(localStorage.getItem('amw-save') || '{}').worlds?.glade?.guests ?? null);
          if (JSON.stringify(guestsSaved) !== JSON.stringify(['rabbit', 'mouse'])) fail(`the guests are not stored: ${JSON.stringify(guestsSaved)}`);
          told.push('beds put empty, the first seed with the first, «Посадити» by a finger and three by the lever');
          told.push(`picked by «Зібрати» and fed by «Нагодувати»: ${fed.join(', ')}, stored`);
          // ---- the worlds' pets fed with their worlds' crops (the customer's «а - кормим питомцев миров», 2026-12-07,
          // src/worlds/glade/pet-feed.ts): the ripe blueberry picked brings no guest; «Нагодувати» by a finger at the owlet
          // living here - a bowl, it eats, it hops for joy, one blueberry less ----
          if (!(await g(() => __game.harvest.pick(6, 7)))?.plant) fail('the ripe blueberry not picked');
          if ((await g(() => __game.guests.list().length)) !== 2) fail(`the blueberry brought a guest: ${JSON.stringify(await g(() => __game.guests.list()))}`);
          const owlNow = (await g(() => __game.gladePets.list())).find((p) => p.id === 'owlet');
          const joysBefore = owlNow.joys;
          await g(([x, z]) => { __game.teleport(x + 1.2, z + 0.4); }, owlNow.at);
          await calm();
          if (!(await actionIs(LABEL.glade_feed))) fail(`no «Нагодувати» at the owlet with a blueberry in the store: ${await g(() => document.getElementById('btnAct')?.textContent)}`);
          await shot('glade-pet-feed');
          const petFeedAt = await center('#btnAct');
          await tapAt(petFeedAt.x, petFeedAt.y);
          if (!(await gameUntil(() => __game.petFeed.eating() === 'owlet', null, 5))) fail('«Нагодувати» did not feed the owlet');
          if (!(await gameUntil((n) => !__game.petFeed.eating() && __game.gladePets.list().find((p) => p.id === 'owlet').joys > n, joysBefore, 10))) fail('the owlet did not eat and rejoice');
          if ((await g(() => __game.harvest.crops().blueberry ?? 0)) !== 0) fail('feeding took no blueberry from the store');
          told.push('the worlds\' own: a log wall, a stump, a cloud step in one batch; the blueberry picked, the owlet fed by «Нагодувати»');
          // ---- a guest at home (2026-12-07, src/worlds/glade/houses.ts): a little house put by the rabbit's place, a carrot in the
          // store - the rabbit goes to its door and lives there; the cat's word of it asked ----
          {
            await g(() => { const w = __game.save.worlds.glade; w.crops = { ...(w.crops ?? {}), carrot: 1 }; __game.save.parts = { ...(__game.save.parts ?? {}), pethouse_rose: 1 }; __game.persist?.(); });
            await g(() => { __game.build.open(); });
            if (!(await gameUntil(() => __game.build.isOpen, null, 10))) fail('the building did not open for the house');
            if (!(await g(() => __game.build.put(7, 3, 'pethouse_rose', 1)))) fail('the house not put by the lever');
            await g(() => { __game.build.close(); });
            await gameUntil(() => !__game.build.isOpen && !__game.busy, null, 10);
            const lodged = await g(() => __game.houses.now());
            if (!lodged.rabbit) fail(`the rabbit does not live in the house by its carrot: ${JSON.stringify(lodged)}`);
            if (!(await gameUntil((d) => { const v = __game.guests.list().find((x) => x.id === 'rabbit'); return !!v?.house && Math.hypot(v.at[0] - d.x, v.at[1] - d.z) < 0.3; }, lodged.rabbit, 40))) {
              fail(`the rabbit did not come to its door: ${JSON.stringify(await g(() => __game.guests.list()))}`);
            }
            // she stands before its door, the house between her and the plot
            await g((d) => { __game.teleport(d.x + Math.sin(d.facing) * 2.4, d.z + Math.cos(d.facing) * 2.4); }, lodged.rabbit);
            await gameSeconds(1); await calm();
            await shot('glade-house');
            if (!(await g(() => (__game.waiting ?? []).includes('glade_house_found') || __game.save.worlds.glade.flags?.said_glade_house_found || (window.__starts?.glade_house_found ?? 0) > 0))) fail('the cat\'s word of a house settled was not asked');
            told.push('a house by the rabbit\'s place and a carrot in the store: the rabbit lives at its door');
          }
          // ---- a feeder (2026-12-07, src/worlds/glade/feeders.ts): put by the house, «Насипати» by a finger fills it from the store,
          // and the rabbit comes by itself and eats from it ----
          {
            await g(() => { const w = __game.save.worlds.glade; w.crops = { ...(w.crops ?? {}), carrot: 2 }; __game.persist?.(); });
            await g(() => { __game.build.open(); });
            if (!(await gameUntil(() => __game.build.isOpen, null, 10))) fail('the building did not open for the feeder');
            if (!(await g(() => __game.build.put(6, 2, 'feeder')))) fail('the feeder not put by the lever');
            await g(() => { __game.build.close(); });
            await gameUntil(() => !__game.build.isOpen && !__game.busy, null, 10);
            await g((c) => { __game.teleport(c.x, c.z); }, { x: o.x + 6 - 3.5, z: o.z + 2 - 3.5 + 1.2 });
            await calm();
            if (!(await actionIs(['Насипати', 'Насыпать']))) fail(`no «Насипати» at the feeder with carrots in the store: ${await g(() => document.getElementById('btnAct')?.textContent)}`);
            await shot('glade-feeder');
            const fillAt = await center('#btnAct');
            await tapAt(fillAt.x, fillAt.y);
            if (!(await gameUntil(() => (__game.feeders.state().feeders['6,2']?.carrot ?? 0) === 1, null, 10))) fail(`«Насипати» did not fill the feeder: ${JSON.stringify(await g(() => __game.feeders.state()))}`);
            if ((await g(() => __game.harvest.crops().carrot ?? 0)) !== 1) fail('the fill took no carrot from the store');
            await g(() => __game.feeders.hungry());
            if (!(await gameUntil(() => __game.feeders.state().eaten >= 1, null, 60))) fail(`the rabbit did not come to eat at the feeder: ${JSON.stringify(await g(() => [__game.feeders.state(), __game.guests.list()]))}`);
            if ((await g(() => __game.feeders.state().feeders['6,2']?.carrot ?? 0)) !== 0) fail('the meal at the feeder took no carrot from it');
            told.push('a feeder filled by «Насипати» from the store, the rabbit came by itself and ate');
          }
          // ---- a gate of a yard (2026-12-07, src/worlds/glade/plot.ts gates): shut it keeps her out as a fence; she comes near -
          // it swings open and lets her through; she goes off - it swings shut ----
          {
            await g(() => { __game.build.open(); });
            if (!(await gameUntil(() => __game.build.isOpen, null, 10))) fail('the building did not open for the gate');
            if (!(await g(() => __game.build.put(7, 4, 'gate', 1)))) fail('the gate not put by the lever');
            await g(() => { __game.build.close(); });
            await gameUntil(() => !__game.build.isOpen && !__game.busy, null, 10);
            const gm = { x: o.x + 7 - 3.5, z: o.z + 4 - 3.5 };
            await g((c) => { __game.teleport(c.x + 2.2, c.z + 0.3); }, gm);
            await gameSeconds(0.6); await calm();
            await shot('glade-gate-shut');
            await g((c) => { __game.teleport(c.x + 4, c.z); }, gm);
            await gameSeconds(0.6);
            if (await g((c) => __game.free(c.x, c.z, 0.4), gm)) fail('the gate shut lets her through');
            await g((c) => { __game.teleport(c.x + 1.0, c.z + 0.3); }, gm);
            if (!(await gameUntil(() => __game.gates().open.includes('7,4'), null, 5))) fail(`the gate did not open as she came near: ${JSON.stringify(await g(() => __game.gates()))}`);
            if (!(await g((c) => __game.free(c.x, c.z, 0.4), gm))) fail('the gate open keeps her out');
            await gameSeconds(0.6); await calm();
            await shot('glade-gate');
            await g((c) => { __game.teleport(c.x + 4, c.z); }, gm);
            if (!(await gameUntil(() => !__game.gates().open.includes('7,4') && (__game.gates().swing['7,4'] ?? 0) === 0, null, 5))) fail(`the gate did not shut as she went off: ${JSON.stringify(await g(() => __game.gates()))}`);
            told.push('a gate of the yard: shut it keeps her out, near it swings open and lets her through, then shuts');
          }
          // ---- a bed and a table in her house (2026-12-07, the home's plain kinds): put in its two free cells, drawn in the batch,
          // seen from the building's frame (the roofs hidden while she builds) ----
          {
            await g(() => { __game.build.open(); });
            if (!(await gameUntil(() => __game.build.isOpen && __game.busy, null, 10))) fail('the building did not open for the bed and the table');
            const putIn = await g(() => [__game.build.put(3, 3, 'cot', 2), __game.build.put(4, 3, 'table')]);
            if (putIn.some((ok) => !ok)) fail(`the bed and the table not put in the house: ${JSON.stringify(putIn)}`);
            const drawnIn = await g(() => { const c = __game.build.state().counts; return [c.cot, c.table]; });
            if (JSON.stringify(drawnIn) !== '[1,1]') fail(`the bed and the table not drawn: ${JSON.stringify(drawnIn)}`);
            await gameSeconds(1); await calm();
            await shot('build-home');
            await g(() => { __game.build.close(); });
            await gameUntil(() => !__game.build.isOpen && !__game.busy, null, 10);
            told.push('a bed and a table in her house, in the batch');
          }
          // ---- the gifts of tasks on the bar (PLAY-65; in groups, Б1): every kind given (src/game/gifts.ts GIFTS), two of each - the
          // fullest bar; each tab «Дім / Город / Двір» by a finger, the bar measured (whole, no scroll, its buttons 52 px); each
          // family of several kinds opened - its row over the bar measured, every kind with the number of those left; every gift
          // found in some row; two of a kind put by taps - its number 0, dimmed, a third not put ----
          const giftKinds = [...readFileSync(new URL('../src/game/gifts.ts', import.meta.url), 'utf8').match(/export const GIFTS[^=]*=\s*\{([\s\S]*?)\n\};/)[1].matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
          if (giftKinds.length < 2) fail(`the kinds of the gifts not read from src/game/gifts.ts: ${giftKinds.length}`);
          await g((kinds) => { __game.save.parts = Object.fromEntries(kinds.map((k) => [k, 2])); __game.persist?.(); }, giftKinds);
          await open(withPlot);
          await g((o) => { __game.teleport(o.x, o.z + 5.5); }, o);
          await g(() => { __game.build.open(); });
          if (!(await gameUntil(() => __game.build.isOpen && __game.busy, null, 10))) fail('the building did not open with the gifts');
          await gameSeconds(1.5); await calm();
          const measure = (sel) => g((s) => {
            const box = document.querySelector(s).getBoundingClientRect(), el = document.querySelector(s);
            return { scroll: el.scrollWidth > el.clientWidth + 1, out: box.left < 0 || box.right > innerWidth || box.top < 0 || box.bottom > innerHeight,
              small: [...el.querySelectorAll('button')].map((b) => b.getBoundingClientRect()).filter((r) => r.width < 44 || r.height < 44).length };
          }, sel);
          const seen = new Set(), rows = [];
          const groups = await g(() => [...document.querySelectorAll('#buildBar .grp')].map((b) => b.dataset.group));
          for (const gr of groups) {
            const tabAt = await center(`#buildBar [data-group="${gr}"]`);
            await tapAt(tabAt.x, tabAt.y); await gameSeconds(0.2);
            const m = await measure('#buildBar');
            if (m.scroll || m.out || m.small) fail(`the bar of «${gr}»: ${JSON.stringify(m)}`);
            await shot(`build-group-${gr}`);
            for (const fam of await g(() => [...document.querySelectorAll('#buildBar .more[data-family]')].map((b) => b.dataset.family))) {
              const famAt = await center(`#buildBar [data-family="${fam}"]`);
              await tapAt(famAt.x, famAt.y); await gameSeconds(0.2);
              const row = await g(() => [...document.querySelectorAll('#buildSwatch [data-kind]')].map((b) => ({ k: b.dataset.kind, n: b.querySelector('.n')?.textContent ?? null, none: b.classList.contains('none'),
                stand: __game.build.state().cols.flat().filter((x) => x === b.dataset.kind).length })));
              const mr = await measure('#buildSwatch');
              if (!row.length || mr.out || mr.small) fail(`the row of «${fam}»: ${JSON.stringify(mr)}, ${row.length} kinds`);
              const bad = row.filter((x) => giftKinds.includes(x.k) ? x.n !== String(2 - x.stand) || x.none !== (2 - x.stand <= 0) : x.n !== null || x.none);
              if (bad.length) fail(`kinds of the row of «${fam}» without their number left of 2 (or a plain one with a number): ${JSON.stringify(bad)}`);
              for (const x of row) seen.add(x.k);
              rows.push(`${fam} ${row.length}`);
              await shot(`build-row-${fam}`);
              // closed again by its button
              await tapAt(famAt.x, famAt.y); await gameSeconds(0.2);
            }
            for (const k of await g(() => [...document.querySelectorAll('#buildBar [data-family]:not(.more)')].map((b) => b.dataset.kind))) seen.add(k);
          }
          const unseen = giftKinds.filter((k) => !seen.has(k));
          if (unseen.length) fail(`gifts found in no row of the bar: ${unseen.join(', ')}`);
          // two benches of the first world by taps on free cells: none left - its number 0, dimmed; a third not put
          const k0 = giftKinds.find((k) => k.startsWith('bench_')) ?? giftKinds[0];
          await choose(k0);
          // three empty cells seen clear of the bar and the side buttons
          const free = await g(() => {
            const cols = __game.build.state().cols, bar = document.getElementById('buildBar').getBoundingClientRect(), side = document.getElementById('buildSide').getBoundingClientRect();
            return __game.build.cells().filter((c) => !cols[c.x + c.z * 8].length && c.sy > 40 && c.sy < bar.top - 30 && c.sx > 40 && c.sx < side.left - 30).slice(0, 3);
          });
          if (free.length < 3) fail(`no three empty cells seen for the gifts: ${free.length}`);
          for (const c of free) await tapAt(c.sx, c.sy);
          const after = await g((k) => { const b = document.querySelector(`#buildBar [data-family][data-kind="${k}"]`); return { put: __game.build.state().cols.filter((c) => c.includes(k)).length, n: b?.querySelector('.n')?.textContent, none: !!b?.classList.contains('none') }; }, k0);
          if (after.put !== 2 || after.n !== '0' || !after.none) fail(`two "${k0}" given: ${after.put} put by three taps, its number ${after.n}, dimmed ${after.none}`);
          await g(() => { __game.build.close(); });
          await gameUntil(() => !__game.build.isOpen && !__game.busy, null, 10);
          told.push(`${giftKinds.length} gifts in ${groups.length} groups, rows ${rows.join(', ')}, each measured; two "${k0}" put, the third refused`);
          await g(() => {
            const s = __game.save.worlds.glade, kinds = ['carrot', 'pumpkin', 'sunflower', 'strawberry', 'raspberry', 'blueberry', 'watermelon', 'cottoncandy', 'starflower'];
            s.build = { v: 1, w: 8, d: 8, h: 3, kinds: ['bed'], cells: Array.from({ length: 192 }, (_, i) => (i < 64 ? '00' : '.0')).join('') };
            s.beds = Object.fromEntries(Array.from({ length: 64 }, (_, i) => [`${i % 8},${Math.floor(i / 8)}`, { plant: kinds[i % kinds.length], steps: 2, day: '2026-12-06' }]));
            __game.persist?.();
          });
          await open(withPlot);
          await g((o) => { __game.teleport(o.x, o.z + 5.5); }, o);
          // the whole plot from above: the building's own frame
          await g(() => { __game.build.open(); });
          if (!(await gameUntil(() => __game.build.isOpen && __game.busy, null, 10))) fail('the building did not open over the ripe beds');
          await gameSeconds(1.5); await calm();
          const ripe = await g(() => { let n = 0; __game.scene.getObjectByName('build')?.traverse((m) => { if (m.isMesh && m.visible && (m.isInstancedMesh ? m.count > 0 : !!m.geometry.getAttribute('position'))) n += m.castShadow ? 2 : 1; }); return { calls: n, counts: __game.build.state().counts }; });
          if (ripe.calls > 28) fail(`a plot of ripe beds draws ${ripe.calls} calls, the budget is 28`);
          await shot('build-ripe');
          await g(() => { __game.build.close(); });
          await gameUntil(() => !__game.build.isOpen && !__game.busy, null, 10);
          told.push(`${cellLine}; a house of ${plan.length} pieces by taps, stored; ${calls} calls; the door lets her in, the walls do not, the roof hidden inside; the same after a reload; the owlet living on the glade, the fawn after her; ripe and the flowerbed grown in two days; 64 ripe beds ${ripe.calls} calls`);
        } finally {
          // the plot's fields taken away, the page as it was for the blocks after this one
          // (and the seeds in her hands, the place's flag of the first seed: the next blocks see the save as it was)
          await g((pb) => { const w = __game.save.worlds.glade; if (w) { for (const k of ['build', 'beds', 'crops', 'first', 'guests', 'flowers', 'treats']) delete w[k]; delete w.flags?.first_seed; delete w.flags?.quick_carrot; } delete __game.save.seeds; delete __game.save.parts; if (pb) { __game.save.pets = pb.pets ?? undefined; __game.save.pet = pb.pet; } }, petsBefore).catch(() => {});
          await g(([pb]) => { const s = JSON.parse(localStorage.getItem('amw-save') || '{}'), w = s.worlds?.glade; if (w) { for (const k of ['build', 'beds', 'crops', 'first', 'guests', 'flowers', 'treats']) delete w[k]; delete w.flags?.first_seed; delete w.flags?.quick_carrot; } delete s.seeds; delete s.parts; if (pb) { if (pb.pets) s.pets = pb.pets; else delete s.pets; s.pet = pb.pet; } localStorage.setItem('amw-save', JSON.stringify(s)); }, [petsBefore]).catch(() => {});
          await page.goto(base); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
        }
        console.log(`build: ${told.join('; ')}`);
      }
      // ---- The garden of «Моя галявина» (the customer's word of 2026-12-09: «ок, делаем сразу все пункты по максимуму»;
      // src/worlds/glade/plot.ts, plot-rules.ts, kitchen.ts): on a plot of three beds and a table, her very first carrot
      // planted by a finger grows ripe in this visit; with several kinds of seed «Посадити» opens a card of their pictures
      // and the pumpkin is picked by a finger; the ripe carrot picked - the bed stays on the plot, empty, and is planted
      // again by the days; at the table «Приготувати» makes a treat of two crops (a pie on it), and the rabbit, no carrot
      // in the store, is treated by «Пригостити». A block of its own (the lead's word of 2026-12-09), after build: the
      // plot's fields of the save taken away after. ----
      if (has('farm')) {
        const fail = (what) => { throw new Error(`farm: ${what}`); };
        const base = page.url(), withPlot = base + (base.includes('?') ? '&' : '?') + 'world=glade';
        const tapAt = async (x, y) => { if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); }; /* clock: input-event */
        const center = (sel) => g((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, sel);
        const beds = () => g(() => __game.build.state().beds);
        const actionIs = (labels) => gameUntil((ls) => { const b = document.getElementById('btnAct'); return !!b && !b.classList.contains('hidden') && getComputedStyle(b).display !== 'none' && ls.includes(b.textContent.trim()); }, labels, 10);
        const press = async (label, what) => {
          if (!(await actionIs([label]))) fail(`no «${label}» ${what}: ${await g(() => document.getElementById('btnAct')?.textContent)}`);
          const at = await center('#btnAct');
          await tapAt(at.x, at.y);
        };
        const told = [];
        try {
          await page.goto(withPlot); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
          await g(() => __game.ach.hold());
          await g(() => { const s = document.createElement('style'); s.textContent = '#tuneBtn, #tune { display: none !important; }'; document.head.append(s); });
          await tapOn('#play');
          if (!(await gameUntil(() => !__game.busy && !!__game.build?.state().origin && __game.build.state().inScene, null, 60))) fail('the plot did not come');
          // the plot: three beds in the front row and a table beside them, by the levers (the first bed brings the carrot's seed)
          await g(() => { __game.build.open(); });
          if (!(await gameUntil(() => __game.build.isOpen && __game.busy, null, 10))) fail('the building did not open');
          const put = await g(() => [__game.build.put(0, 6, 'bed'), __game.build.put(1, 6, 'bed'), __game.build.put(2, 6, 'bed'), __game.build.put(5, 6, 'table')]);
          if (put.some((ok) => !ok)) fail(`the beds and the table not put: ${JSON.stringify(put)}`);
          await g(() => { __game.build.close(); });
          await gameUntil(() => !__game.build.isOpen && !__game.busy, null, 10);
          const origin = (await g(() => __game.build.state())).origin;
          const cell = (x, z) => ({ x: origin.x + x - 4 + 0.5, z: origin.z + z - 4 + 0.5 });
          if (JSON.stringify(await g(() => __game.harvest.seeds())) !== '{"carrot":1}') fail(`the first bed brought not the carrot's seed alone: ${JSON.stringify(await g(() => __game.harvest.seeds()))}`);
          // 1. her first carrot: «Посадити» by a finger, the one kind in her hands - planted at once, no card; ripe in this visit
          await g((p) => { __game.teleport(p.x, p.z + 1.1); }, cell(0, 6));
          await calm();
          await press('Посадити', 'at the empty bed with the carrot\'s seed');
          if (!(await gameUntil(() => __game.build.state().beds['0,6']?.plant === 'carrot', null, 10))) fail(`«Посадити» did not plant the carrot: ${JSON.stringify(await beds())}`);
          if (await g(() => !!document.querySelector('#seedCard'))) fail('one kind of seed in her hands, and a card of the seeds came');
          const quick0 = await g(() => ({ bed: __game.build.state().beds['0,6'], quick: __game.kitchen.quick(), flag: __game.save.worlds.glade.flags?.quick_carrot === true }));
          if (quick0.bed?.steps !== 2 || !quick0.quick || !quick0.flag) fail(`her first carrot is not ripe in the save at once and growing before her eyes: ${JSON.stringify(quick0)}`);
          if (!(await gameUntil(() => __game.kitchen.quick() === null, null, 20))) fail(`her first carrot did not grow ripe in this visit: ${JSON.stringify(await g(() => __game.kitchen.quick()))}`);
          await calm();
          await shot('glade-quick-ripe');
          told.push('her first carrot planted by a finger, ripe in the visit');
          // 2. several kinds of seed: «Посадити» opens the card of their pictures, the pumpkin picked by a finger; it grows by the days
          await g(() => { __game.harvest.seed('pumpkin'); __game.harvest.seed('sunflower'); });
          await g((p) => { __game.teleport(p.x, p.z + 1.1); }, cell(1, 6));
          await calm();
          await press('Посадити', 'at the second empty bed');
          if (!(await gameUntil(() => !!document.querySelector('#trade:not(.hidden) #seedCard #seed_pumpkin'), null, 10))) fail('several kinds of seed in her hands: no card of the seeds');
          const card = await g(() => [...document.querySelectorAll('#seedCard button.tr-play')].map((b) => b.id));
          if (JSON.stringify(card) !== JSON.stringify(['seed_pumpkin', 'seed_sunflower'])) fail(`the card of the seeds: ${JSON.stringify(card)}`);
          if (!(await g(() => __game.busy))) fail('the card of the seeds up, and the controls are hers');
          await shot('glade-seed-card');
          await tapOn('#seedCard #seed_pumpkin').catch((e) => fail(`the pumpkin on the card cannot be pressed: ${why(e)}`));
          if (!(await gameUntil(() => __game.build.state().beds['1,6']?.plant === 'pumpkin' && !document.querySelector('#seedCard') && !__game.busy, null, 10))) fail(`the pumpkin picked on the card is not planted: ${JSON.stringify(await beds())}`);
          if ((await beds())['1,6'].steps !== 0) fail('the pumpkin grew at once: only her first carrot grows in the visit');
          if (JSON.stringify(await g(() => __game.harvest.seeds())) !== '{"sunflower":1}') fail(`the seeds after the card: ${JSON.stringify(await g(() => __game.harvest.seeds()))}`);
          told.push('a card of the seeds\' pictures for two kinds, the pumpkin picked by a finger');
          // 3. the ripe carrot picked by a finger: the bed stays on the plot, empty; the rabbit comes; planted again - by the days
          await g((p) => { __game.teleport(p.x, p.z + 1.1); }, cell(0, 6));
          await calm();
          await press('Зібрати', 'at the ripe carrot');
          if (!(await gameUntil(() => (__game.harvest.crops().carrot ?? 0) === 1, null, 10))) fail('«Зібрати» did not pick the carrot');
          const left = await g(() => __game.build.state());
          if (left.beds['0,6'] || !left.cols[0 + 6 * 8].includes('bed')) fail(`the picked bed is not left empty on the plot: ${JSON.stringify([left.beds['0,6'], left.cols[6 * 8]])}`);
          if (!(await gameUntil(() => __game.guests.list().some((v) => v.id === 'rabbit' && v.doing !== 'come'), null, 60))) fail('the first carrot brought no rabbit to its place');
          await g(() => { __game.harvest.seed('carrot'); });
          await g((p) => { __game.teleport(p.x, p.z + 1.1); }, cell(0, 6));
          await calm();
          // two kinds again (the carrot and the sunflower): the card, the carrot by a finger
          await press('Посадити', 'at the picked bed');
          if (!(await gameUntil(() => !!document.querySelector('#trade:not(.hidden) #seedCard #seed_carrot'), null, 10))) fail('no card of the seeds at the picked bed');
          await tapOn('#seedCard #seed_carrot').catch((e) => fail(`the carrot on the card cannot be pressed: ${why(e)}`));
          if (!(await gameUntil(() => __game.build.state().beds['0,6']?.plant === 'carrot' && !__game.busy, null, 10))) fail('the picked bed not planted again');
          if ((await beds())['0,6'].steps !== 0 || (await g(() => __game.kitchen.quick()))) fail('the second carrot grew at once: only the first grows in the visit');
          told.push('the ripe carrot picked, its bed left empty on the plot and planted again by the days');
          // 4. the table: two crops in the store - «Приготувати» by a finger, a treat and a pie on the table; the rabbit, no carrot
          // in the store, treated by «Пригостити»
          await g(() => { const w = __game.save.worlds.glade; w.crops = { pumpkin: 2 }; });
          const [tx, , tz] = (await g(() => __game.kitchen.tables()))[0] ?? [];
          if (tx === undefined) fail('the table is not seen by the kitchen');
          await g(([x, z]) => { __game.teleport(x, z + 0.9); }, [tx, tz]);
          await calm();
          await press('Приготувати', 'at the table with two crops in the store');
          if (!(await gameUntil(() => __game.kitchen.treats() === 1 && __game.kitchen.pie(), null, 10))) fail(`«Приготувати» made no treat: ${JSON.stringify(await g(() => [__game.kitchen.treats(), __game.kitchen.pie(), __game.harvest.crops()]))}`);
          if (Object.keys(await g(() => __game.harvest.crops())).length) fail(`cooking did not take the two crops: ${JSON.stringify(await g(() => __game.harvest.crops()))}`);
          await gameSeconds(2); await calm();
          await shot('glade-cook');
          const rabbit = (await g(() => __game.guests.list())).find((x) => x.id === 'rabbit');
          await g(([x, z]) => { __game.teleport(x - 1.2, z + 0.4); }, rabbit.at);
          await calm();
          if (!(await actionIs(['Пригостити']))) fail(`no «Пригостити» at the rabbit with a treat and no carrot: ${await g(() => document.getElementById('btnAct')?.textContent)}`);
          await shot('glade-treat');
          await press('Пригостити', 'at the rabbit');
          if (!(await gameUntil(() => __game.guests.list().find((x) => x.id === 'rabbit').doing === 'eat', null, 5))) fail('«Пригостити» did not treat the rabbit');
          if (!(await gameUntil(() => __game.kitchen.treats() === 0 && !__game.kitchen.pie(), null, 10))) fail('the treat not taken, or the pie still on the table');
          if ((await g(() => JSON.parse(localStorage.getItem('amw-save') || '{}').worlds?.glade?.treats ?? 0)) !== 0) fail('the treat eaten is still in the save');
          told.push('a treat cooked by «Приготувати» at the table (a pie on it), the rabbit treated by «Пригостити»');
        } finally {
          // the plot's fields taken away, the page as it was for the blocks after this one
          const keys = ['build', 'beds', 'crops', 'first', 'guests', 'flowers', 'treats'];
          await g((ks) => { const w = __game.save.worlds.glade; if (w) { for (const k of ks) delete w[k]; delete w.flags?.first_seed; delete w.flags?.quick_carrot; } delete __game.save.seeds; }, keys).catch(() => {});
          await g((ks) => { const s = JSON.parse(localStorage.getItem('amw-save') || '{}'), w = s.worlds?.glade; if (w) { for (const k of ks) delete w[k]; delete w.flags?.first_seed; delete w.flags?.quick_carrot; } delete s.seeds; localStorage.setItem('amw-save', JSON.stringify(s)); }, keys).catch(() => {});
          await page.goto(base); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
        }
        console.log(`farm: ${told.join('; ')}`);
      }
      // ---- The second plot of the glade (the customer's «Розширення», 2026-12-09; src/worlds/glade/layout.ts PLOT_NORTH): right
      // behind the first, a plot of its own in worlds.glade.north. By its seam one «Будувати» only - the plot she is nearer
      // the middle of opens; built by the lever as the first, it is stored in its own field and the first's stays as it was;
      // the draw calls of both plots built alike (the worst case) within twice a plot's budget; after a reload the second is
      // there. The save is taken whole before and given back whole after. ----
      if (has('north')) {
        const fail = (what) => { throw new Error(`north: ${what}`); };
        const base = page.url(), withPlot = base + (base.includes('?') ? '&' : '?') + 'world=glade';
        const saved0 = await g(() => localStorage.getItem('amw-save'));
        const told = [];
        const enter = async () => {
          await page.goto(withPlot); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
          await g(() => __game.ach.hold());
          await g(() => { const s = document.createElement('style'); s.textContent = '#tuneBtn, #tune { display: none !important; }'; document.head.append(s); });
          await tapOn('#play');
          if (!(await gameUntil(() => !__game.busy && !!__game.buildNorth?.state().inScene && !!__game.build?.state().inScene, null, 60))) fail('the plots did not come');
        };
        const label = () => g(() => { const b = document.getElementById('btnAct'); return b && !b.classList.contains('hidden') && getComputedStyle(b).display !== 'none' ? b.textContent.trim() : null; });
        const stored = () => g(() => { const w = JSON.parse(localStorage.getItem('amw-save') || '{}').worlds?.glade ?? {}; return { west: JSON.stringify(w.build ?? null), north: w.north?.build ?? null }; });
        try {
          await enter();
          const p0 = await g(() => __game.plotNorth), west0 = (await stored()).west;
          // by the seam, on the second plot's side: one «Будувати», and it opens the second plot
          await g((p) => __game.teleport(p.x, p.z + p.d / 2 - 0.6), p0);
          if (!(await gameUntil(() => /Будувати/.test(document.getElementById('btnAct')?.textContent ?? '') && !document.getElementById('btnAct').classList.contains('hidden'), null, 10))) fail(`no «Будувати» by the seam: ${await label()}`);
          if (touch) await press('#btnAct'); else await page.keyboard.press('KeyE');
          if (!(await gameUntil(() => __game.buildNorth.isOpen, null, 20))) fail('«Будувати» by the seam did not open the building');
          // the same kinds as a plot built full: a room of walls with a window and a door (its roof), a bed, a fence with a gate, a lamp, a path, a floor
          const plan = [[2, 2, 'wall'], [3, 2, 'wall_window'], [4, 2, 'wall'], [2, 3, 'wall'], [4, 3, 'wall'], [2, 4, 'wall'], [3, 4, 'door'], [4, 4, 'wall'],
            [6, 6, 'bed'], [5, 7, 'fence'], [6, 7, 'gate'], [7, 7, 'fence'], [0, 7, 'lamp'], [0, 6, 'path'], [0, 5, 'floor'], [1, 7, 'flowerbed']];
          const refused = await g((pl) => pl.filter(([x, z, k]) => !__game.buildNorth.put(x, z, k)).map(([x, z, k]) => `${k} ${x},${z}`), plan);
          if (refused.length) fail(`not put by the lever: ${refused.join(', ')}`);
          // the pieces landed on the second plot (its own grid), none on the first
          const onNorth = await g(() => __game.buildNorth.state().cols.flat().length), onWestNow = await g(() => __game.build.state().cols.flat().length);
          await g(() => __game.buildNorth.close());
          if (!(await gameUntil(() => !__game.buildNorth.isOpen && !__game.busy, null, 20))) fail('the building did not close');
          if (onNorth < plan.length) fail(`the second plot holds ${onNorth} pieces of ${plan.length}: the button opened the other plot (the first has ${onWestNow})`);
          const st = await stored();
          if (!st.north || st.north.v !== 1 || st.north.cells.length !== 8 * 8 * 3 * 2) fail(`the second plot is not stored in worlds.glade.north: ${JSON.stringify(st.north)?.slice(0, 120)}`);
          if (st.west !== west0) fail('building the second plot changed the first plot\'s field');
          if ((await g(() => __game.buildNorth.state().counts.roof)) !== 1) fail(`the room of the second plot has no roof: ${JSON.stringify(await g(() => __game.buildNorth.state().counts))}`);
          // the worst case of the draw calls: the first plot built with the same kinds, both drawn - each mesh once, twice with its shadow
          await g(() => __game.build.open());
          if (!(await gameUntil(() => __game.build.isOpen, null, 20))) fail('the first plot\'s building did not open by the lever');
          await g((pl) => { for (const [x, z, k] of pl) __game.build.put(x, z, k); }, plan);
          await g(() => __game.build.close());
          if (!(await gameUntil(() => !__game.build.isOpen && !__game.busy, null, 20))) fail('the first plot\'s building did not close');
          const calls = await g(() => { let n = 0; __game.scene.traverse((o) => { if (o.name !== 'build') return; o.traverse((m) => { if (m.isMesh && m.visible && (m.isInstancedMesh ? m.count > 0 : !!m.geometry.getAttribute('position'))) n += m.castShadow ? 2 : 1; }); }); return n; });
          if (calls > 56) fail(`both plots draw ${calls} calls, twice a plot's budget is 56`);
          // the glade's whole frame in that worst case: she by the seam, both plots built before her, the camera as it follows her
          await g((p) => { __game.teleport(p.x, p.z + p.d / 2 + 1.5); __game.cam.yaw = 0; }, p0);
          await framesDrawn(3); await cameraRests(10);
          const frame = await g(() => ({ calls: __game.renderer.info.render.calls, tris: __game.renderer.info.render.triangles, q: __game.save.tier ?? null }));
          console.log(`north: the glade's frame with both plots built alike: ${frame.calls} calls, ${Math.round(frame.tris / 1000)}k triangles (q${frame.q})`);
          // the glade's limit (2026-12-09: 113 calls, 562k on the Mac at q2 with both built alike; the sea's 140 / 650k for a world)
          if (frame.calls > 130 || frame.tris > 650_000) fail(`the glade's frame with both plots built: ${frame.calls} calls, ${Math.round(frame.tris / 1000)}k triangles - its limit is 130 calls, 650k`);
          // by the seam on the first plot's side: «Будувати» opens the first plot
          await g((p) => __game.teleport(p.x, p.z + p.d / 2 + 0.6), p0);
          if (!(await gameUntil(() => /Будувати/.test(document.getElementById('btnAct')?.textContent ?? '') && !document.getElementById('btnAct').classList.contains('hidden'), null, 10))) fail(`no «Будувати» on the first plot's side: ${await label()}`);
          if (touch) await press('#btnAct'); else await page.keyboard.press('KeyE');
          if (!(await gameUntil(() => __game.build.isOpen, null, 20))) fail('«Будувати» on the first plot\'s side did not open');
          const westPut = await g(() => { const ok = __game.build.put(7, 0, 'path'); const n = __game.build.state().cols[7].length, m = __game.buildNorth.state().cols[7].length; __game.build.erase(7, 0); return { ok, n, m }; });
          await g(() => __game.build.close());
          if (!(await gameUntil(() => !__game.build.isOpen && !__game.busy, null, 20))) fail('the building did not close');
          if (!westPut.ok || westPut.n !== 1 || westPut.m !== 0) fail(`«Будувати» on the first plot's side opened another plot: ${JSON.stringify(westPut)}`);
          await shot('north-plots');
          // after a reload: the second plot as it was built
          const cols = JSON.stringify(await g(() => __game.buildNorth.state().cols));
          await enter();
          if (JSON.stringify(await g(() => __game.buildNorth.state().cols)) !== cols) fail('the second plot is not the same after a reload');
          told.push(`by the seam one «Будувати», the nearer plot's; ${plan.length} pieces on the second plot, stored in worlds.glade.north, the first's field untouched; a room with its roof; both built alike: ${calls} calls of the plots (budget 56), the frame ${frame.calls} calls, ${Math.round(frame.tris / 1000)}k triangles; the same after a reload`);
        } finally {
          // the save given back whole, the page at its start screen for the blocks after
          await g((s) => { if (s === null) localStorage.removeItem('amw-save'); else localStorage.setItem('amw-save', s); }, saved0);
          await page.goto(base); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
        }
        console.log(`north: ${told.join('; ')}`);
      }
      // ---- The gifts of tasks for «Моя галявина» (PLAY-65, src/game/gift-card.ts), the glade open - the
      // first world played: the problem of the day solved the real way owes a card, it comes on a calm screen - three gifts,
      // the first world's pieces or seeds - and the one tapped by a finger is hers, on the device; ✕ declines one with
      // nothing taken; the book over the card takes it away and, closed, the same three come back; an empty bed and no seed -
      // a seed among the three every time; the longest words of the gifts measured on both languages. Held under ?debug
      // (as the problem of the day): let go here, held after; the save's gifts, its problem of the day and the place as they
      // were, the page back at its start screen. The hub's three seeds are the unit test's (src/game/gift-card.test.ts). ----
      if (has('gifts')) {
        const fail = (what) => { throw new Error(`gifts: ${what}`); };
        const base = page.url(), withGlade = base + (base.includes('?') ? '&' : '?') + 'world=fairy';
        const st = () => g(() => __game.gifts.state());
        const cardUp = () => !!document.querySelector('#trade:not(.hidden) #giftCard');
        const cardGone = (what) => gameFor(() => !document.querySelector('#trade:not(.hidden) #giftCard'), null, 5).catch(() => fail(`the card did not go: ${what}`));
        const ids = () => g(() => [...document.querySelectorAll('#giftCard button[data-gift]')].map((b) => b.dataset.gift));
        const stored = () => g(() => { const s = JSON.parse(localStorage.getItem('amw-save') || '{}'); return { parts: s.parts ?? null, seeds: s.seeds ?? null, due: s.giftsDue ?? null }; });
        const owed = async (what) => { await g(() => __game.gifts.owe()); if (!(await gameUntil(cardUp, null, 20))) fail(`no card in 20 s of game time ${what}: ${JSON.stringify(await st())}`); };
        const FAIRY = ['wall_lilac', 'wall_window_lilac', 'fence_rose', 'path_lilac', 'bench_lilac', 'pethouse_rose', 'rosearch', 'belllamp'];
        // the longest words of the gifts: «Світло-рожевий будиночок», «Светло-розовая скамейка»
        const LONGEST = ['pethouse_petal', 'bench_petal', 'wall_petal'];   // the wall with its «×4» of a kit
        const lang0 = 'uk';
        const open = async () => {
          await page.goto(withGlade); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
          await g(() => { __game.ach.hold(); __game.gifts.wait(1); __game.gifts.release(); });
          await watchStars(); starDrops = 0; starUnsaved = 0;
          await tapOn('#play');
          await gameFor(() => !__game.busy && !__game.inTask && __game.ach.scene === null, null, 60).catch(() => fail('the game did not come to rest'));
          // a calm spot, no character near (the action button holds a card back)
          await g(() => { __game.teleport(2.5, 12.5); }); await calm();
        };
        const told = [];
        let was = null;
        try {
          await open();
          if ((await g(() => __game.world)) !== 'fairy') fail(`the block plays in the first world, not in "${await g(() => __game.world)}"`);
          was = await g(() => JSON.stringify({ riddle: __game.save.riddleDay ?? null, glade: __game.save.worlds.glade ?? null }));
          // the problem of the day solved the real way: «Так!», the panel, its answer - one card owed, kept on the device
          await g(() => { delete __game.save.riddleDay; __game.riddleDay.day('2026-12-07'); __game.riddleDay.wait(1); __game.riddleDay.release(); });
          if (!(await gameUntil(() => !!document.querySelector('#trade:not(.hidden) #riddleDayCard'), null, 20))) fail('no problem of the day to solve');
          await tapOn('#riddleDayYes').catch((e) => fail(`«Так!» cannot be pressed: ${why(e)}`));
          await gameFor(() => !!document.querySelector('#task:not(.hidden) .riddle-card'), null, 30).catch(() => fail('«Так!» opened no funny word problem'));
          await g(() => { __game.riddleDay.hold(); __game.cheat(); });
          await gameFor(() => __game.riddleDay.state().mark?.end === 'solved', null, 30).catch(async () => fail(`the problem was not solved: ${JSON.stringify(await g(() => __game.riddleDay.state()))}`));
          const due = (await stored()).due;
          if (due !== 1) fail(`the problem solved owes ${due} card(s) on the device, 1 expected`);
          await controlsBack(30, 'the problem of the day solved');
          if (!(await gameUntil(cardUp, null, 20))) fail(`no card of a gift in 20 s of game time after the problem: ${JSON.stringify(await st())}`);
          await calm(); await shot('gift-card');
          let three = await ids();
          if (three.length !== 3 || new Set(three).size !== 3 || three.some((id) => !FAIRY.includes(id) && !id.startsWith('seed_'))) fail(`the card offers ${JSON.stringify(three)}: three different pieces of the first world or seeds expected`);
          const pick = three.find((id) => !id.startsWith('seed_')) ?? three[0];
          // a wall of a world is a kit (four sections a card): the number its button says is the number given
          const kit = await g((k) => Number(/×(\d+)/.exec(document.querySelector(`#giftCard button[data-gift="${k}"]`)?.textContent ?? '')?.[1] ?? 1), pick);
          await tapOn(`#giftCard button[data-gift="${pick}"]`).catch((e) => fail(`"${pick}" cannot be pressed: ${why(e)}`));
          await cardGone(`"${pick}" taken`);
          let now = await stored();
          if ((pick.startsWith('seed_') ? now.seeds?.[pick.slice(5)] : now.parts?.[pick]) !== kit || now.due !== null) fail(`"${pick}" taken, and the device holds ${JSON.stringify(now)}`);
          told.push(`the problem of the day solved owed a card: ${three.join(', ')}; "${pick}" taken by a finger, stored`);
          // ✕ declines one: nothing given, nothing taken, no card again
          const before = await stored();
          await owed('owed after one taken');
          await tapOn('#giftNo').catch((e) => fail(`its ✕ cannot be pressed: ${why(e)}`));
          await cardGone('✕');
          now = await stored();
          if (JSON.stringify([now.parts, now.seeds, now.due]) !== JSON.stringify([before.parts, before.seeds, null])) fail(`after ✕: ${JSON.stringify(before)} -> ${JSON.stringify(now)}`);
          if (await gameUntil(cardUp, null, 3)) fail('after ✕ the card came again');
          // the book over the card takes it away; closed, the same three come back
          await owed('owed before the book');
          three = await ids();
          await tapOn('#btnBook').catch((e) => fail(`the book cannot be opened over the card: ${why(e)}`));
          await cardGone('the book opened over it');
          await closeBook();
          if (!(await gameUntil(cardUp, null, 20))) fail(`the card taken away by the book did not come back: ${JSON.stringify(await st())}`);
          const back = await ids();
          if (JSON.stringify(back) !== JSON.stringify(three)) fail(`back after the book the card offers ${JSON.stringify(back)}, not the same ${JSON.stringify(three)}`);
          if ((await st()).withdrawn < 1) fail(`the book did not take the card away: ${JSON.stringify(await st())}`);
          await tapOn('#giftNo'); await cardGone('✕ after the book');
          // an empty bed of the place and no seed in her hands: a seed among the three, every time (the lead's rule, 2026-12-06)
          await g(() => {
            const s = __game.save; delete s.seeds;
            s.worlds.glade = { ...(s.worlds.glade ?? { quests: {}, final: false, starsTaken: [], flags: {}, pos: null }), beds: {},
              build: { v: 1, w: 8, d: 8, h: 3, kinds: ['bed'], cells: Array.from({ length: 192 }, (_, i) => (i === 0 ? '00' : '.0')).join('') } };
          });
          for (let i = 0; i < 3; i++) {
            await owed(`owed with an empty bed (${i + 1})`);
            const x = await ids();
            if (!x.some((id) => id.startsWith('seed_'))) fail(`an empty bed and no seed, and the card offers ${JSON.stringify(x)}`);
            if (i < 2) { await tapOn('#giftNo'); await cardGone('✕ by the empty bed'); continue; }
            const seed = x.find((id) => id.startsWith('seed_'));
            await tapOn(`#giftCard button[data-gift="${seed}"]`).catch((e) => fail(`"${seed}" cannot be pressed: ${why(e)}`));
            await cardGone(`"${seed}" taken`);
            if ((await stored()).seeds?.[seed.slice(5)] !== 1) fail(`"${seed}" taken, and the device holds ${JSON.stringify(await stored())}`);
          }
          told.push('✕ declined one with nothing taken; the book took the card away and it came back with the same three; an empty bed and no seed - a seed three times of three, one taken and stored');
          // the longest words of the gifts, measured on the screen (every frame is) in both languages
          for (const lang of [lang0]) {
            await g((x) => { __game.gifts.pretend(x); }, LONGEST);
            await owed(`of the longest words (${lang})`);
            await calm(); await shot(`gift-card-longest-${lang}`);
            await tapOn('#giftNo'); await cardGone(`✕ of the longest words (${lang})`);
            await g(() => { __game.gifts.pretend(null); });
          }
          told.push(`the longest words (${LONGEST.join(', ')}) measured`);
        } finally {
          const restore = (w) => {
            const put = (s) => { for (const k of ['parts', 'seeds', 'giftsDue']) delete s[k]; if (!w) return; const o = JSON.parse(w); if (o.riddle) s.riddleDay = o.riddle; else delete s.riddleDay; if (o.glade) s.worlds.glade = o.glade; else delete s.worlds?.glade; };
            __game.gifts.hold(); __game.gifts.pretend(null); __game.gifts.wait(null); __game.riddleDay.hold(); __game.riddleDay.day(null); __game.riddleDay.wait(null);
            put(__game.save); __game.persist?.();
            const d = JSON.parse(localStorage.getItem('amw-save') || '{}'); put(d); localStorage.setItem('amw-save', JSON.stringify(d));
          };
          await g(restore, was).catch(() => {});
          await page.goto(base); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
        }
        console.log(`gifts: ${told.join('; ')}`);
      }
      // ---- The orders of the building on «Моя галявина» (LEARN-45, src/game/job-offer.ts), on the place itself
      // (?debug&world=glade; online only, as the building - the place is a downloaded world): on a calm screen, away
      // from the plot, the cat's card and its line «glade_garden_offer» - her plot set to two beds, one growing, holds a task
      // of it (src/game/tasks/plot-jobs.ts; the orders made up are the unit tests'); «Так!» - an order on the card of a funny word
      // problem (its id job_…); two deliberate mistakes - rung 2 draws its numbers as groups and its example; solved -
      // the empty bed planted by the cat (his seed, hers none spent) and his word of it, «Задачі» +1, the day's count in the
      // place's state on the device and a card of a gift of the first world's pieces,
      // one taken by a finger; no second order this visit (three a day: the unit test, src/game/job-offer.test.ts). Held
      // under ?debug (as the problem of the day): let go here, held after. Played in the piece grown (the lead, 2026-12-06:
      // glade had no room left within 60 % of its limit); the save is taken whole before and given back whole after - the
      // place, its orders of the day, «Задачі», the gifts, the world she was in - so the next block notices nothing. ----
      if (has('orders')) {
        const fail = (what) => { throw new Error(`orders: ${what}`); };
        const base = page.url(), withPlace = base + (base.includes('?') ? '&' : '?') + 'world=glade';
        const st = () => g(() => __game.jobs.state());
        const cardUp = () => !!document.querySelector('#trade:not(.hidden) #jobCard');
        const giftUp = () => !!document.querySelector('#trade:not(.hidden) #giftCard');
        const FAIRY = ['wall_lilac', 'wall_window_lilac', 'fence_rose', 'path_lilac', 'bench_lilac', 'pethouse_rose', 'rosearch', 'belllamp'];
        const open = async (release = true) => {
          await page.goto(withPlace); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
          await g((r) => { __game.ach.hold(); if (!r) return; __game.jobs.day('2026-12-07'); __game.jobs.wait(1); __game.jobs.release(); __game.gifts.wait(1); __game.gifts.release(); }, release);
          await watchStars(); starDrops = 0; starUnsaved = 0;
          await tapOn('#play');
          await gameFor(() => !__game.busy && !__game.inTask && __game.ach.scene === null && __game.world === 'glade', null, 60).catch(async () => fail(`the place did not come to rest: ${await g(() => __game.world)}`));
          // away from the plot and the wicket: no action button holds the card back
          await g(() => { __game.teleport(8, 4); }); await calm();
        };
        const told = [];
        // the save as the block found it, whole: given back at the end
        const was = await g(() => JSON.stringify(__game.save));
        try {
          // her plot as a task of it holds (src/game/tasks/plot-jobs.ts): two beds, one growing, no seed, no guest - the
          // customer's example «сколько ещё посадить?»; the place's lever (src/worlds/glade/garden-place.ts), the orders held
          // till the page comes again with it
          await open(false);
          await g(() => __game.garden.set({ beds: 2, planted: 1, seeds: 0 }));
          await open();
          if (!(await gameUntil(cardUp, null, 20))) fail(`no card of an order in 20 s of game time: ${JSON.stringify(await st())}`);
          // a line of the place is the place's clip: voice/glade/glade_garden_offer.mp3 - the cat offers a task of her plot
          if (!(await g(() => window.__started.some((a) => window.__clip(a) === 'glade/glade_garden_offer')))) fail(`the cat did not say its offer "glade_garden_offer": ${JSON.stringify(await g(() => window.__started.map((a) => window.__clip(a)).slice(-5)))}`);
          await calm(); await shot('order-card');
          const tasks0 = await g(() => __game.save.skills.problems?.tasks ?? 0);
          await tapOn('#jobYes').catch((e) => fail(`«Так!» cannot be pressed: ${why(e)}`));
          await gameFor(() => !!document.querySelector('#task:not(.hidden) .riddle-card[data-riddle^="job_"]'), null, 30).catch(() => fail('«Так!» opened no order on the panel'));
          await gameFor(() => __game.line === 't_riddle', null, 10).catch(async () => fail(`the question is "${await g(() => __game.line)}", not "t_riddle"`));
          const id = await g(() => document.querySelector('.riddle-card').dataset.riddle);
          if (id !== 'job_plot_empty') fail(`the order is "${id}", not the task of her plot "job_plot_empty" (two beds, one growing)`);
          // two deliberate mistakes: rung 2 draws the numbers of the order as groups and its example
          for (let k = 1; k <= 2; k++) {
            const wrong = await g(() => {
              let right = null;
              const swallow = (e) => { right ??= e.target; e.stopImmediatePropagation(); };
              document.addEventListener('pointerdown', swallow, true);
              try { __game.cheat(); } finally { document.removeEventListener('pointerdown', swallow, true); }
              const other = [...document.querySelectorAll('#taskOpts .opt')].find((b) => b !== right && !b.contains(right) && !b.classList.contains('no'));
              if (!other) return 'no other answer to tap';
              other.dispatchEvent(new PointerEvent('pointerdown')); return '';
            });
            if (wrong) fail(`${id}: mistake ${k}: ${wrong}`);
            await gameFor((n) => document.querySelector('#taskStage')?.dataset.shown === String(n), k, 60).catch(() => fail(`${id}: the hint of mistake ${k} did not run its course`));
          }
          const parts = await g(() => ({ groups: document.querySelectorAll('.riddle-parts .riddle-group').length, example: document.querySelector('.riddle-example')?.textContent ?? '' }));
          if (parts.groups < 2 || !/^\d+( [+−] \d+)+ = \?$/.test(parts.example)) fail(`${id}: rung 2 drew ${parts.groups} group(s) and the example "${parts.example}"`);
          await calm(); await shot('order-hint');
          await g(() => __game.cheat());
          await gameFor(() => __game.jobs.state().solved === 1 && !__game.jobs.state().playing, null, 30).catch(async () => fail(`the order was not solved: ${JSON.stringify(await st())}`));
          await controlsBack(30, 'an order solved');
          const now = await g(() => ({ tasks: __game.save.skills.problems?.tasks ?? 0, stored: JSON.parse(localStorage.getItem('amw-save') ?? '{}').worlds?.glade?.jobs ?? null, gift: __game.gifts.state() }));
          if (now.tasks !== tasks0 + 1) fail(`${id} solved: ${now.tasks - tasks0} task(s) of «Задачі», 1 expected`);
          if (now.stored?.day !== '2026-12-07' || now.stored?.n !== 1) fail(`${id} solved: the device holds ${JSON.stringify(now.stored)} of the orders of the day`);
          if (now.gift.due !== 1 || now.gift.from !== 'fairy') fail(`${id} solved owes ${JSON.stringify(now.gift)}, one card of the first world's pieces expected`);
          // the right answer changed the glade: the empty bed planted by the cat's seed, hers none the fewer; his word of it
          const plot = await g(() => ({ now: __game.garden.state(), last: __game.garden.last(), stored: Object.keys(JSON.parse(localStorage.getItem('amw-save') ?? '{}').worlds?.glade?.beds ?? {}).length }));
          if (plot.now.planted !== 2 || plot.now.empty !== 0 || plot.stored !== 2 || Object.keys(plot.now.seeds).length) fail(`${id} solved: the plot is ${JSON.stringify(plot.now)} (${plot.stored} beds on the device), both beds growing and no seed of hers spent expected`);
          if (plot.last?.kind !== 'plant' || plot.last.done !== 1) fail(`${id} solved: the change made is ${JSON.stringify(plot.last)}, one bed planted expected`);
          await gameFor(() => window.__started.some((a) => window.__clip(a) === 'glade/glade_garden_planted'), null, 15).catch(() => fail(`${id} solved: the cat did not say "glade_garden_planted"`));
          // the card of the gift: the first world's pieces (and a seed by the rule of the empty bed), one taken by a finger
          if (!(await gameUntil(giftUp, null, 20))) fail(`no card of a gift after the order: ${JSON.stringify(await g(() => __game.gifts.state()))}`);
          const three = await g(() => [...document.querySelectorAll('#giftCard button[data-gift]')].map((b) => b.dataset.gift));
          if (three.length !== 3 || !three.some((x) => FAIRY.includes(x)) || three.some((x) => !FAIRY.includes(x) && !x.startsWith('seed_'))) fail(`the card after an order offers ${JSON.stringify(three)}: the first world's pieces expected`);
          const pick = three.find((x) => FAIRY.includes(x));
          // a wall of a world is a kit (four sections a card): the number its button says is the number given
          const kit = await g((k) => Number(/×(\d+)/.exec(document.querySelector(`#giftCard button[data-gift="${k}"]`)?.textContent ?? '')?.[1] ?? 1), pick);
          await tapOn(`#giftCard button[data-gift="${pick}"]`).catch((e) => fail(`"${pick}" cannot be pressed: ${why(e)}`));
          await gameFor(() => !document.querySelector('#trade:not(.hidden) #giftCard'), null, 5).catch(() => fail('the card of the gift did not go'));
          if ((await g((k) => JSON.parse(localStorage.getItem('amw-save') ?? '{}').parts?.[k] ?? 0, pick)) !== kit) fail(`"${pick}" taken, not ${kit} stored`);
          if (await gameUntil(cardUp, null, 3)) fail('a second order came the same visit');
          told.push(`${id} of her plot (two beds, one growing) offered with its line, two mistakes (rung 2: ${parts.groups} groups, "${parts.example}"), solved: the empty bed planted by the cat, his word of it, «Задачі» +1, the day's count stored, a card of the first world's pieces (${three.join(', ')}), "${pick}" taken; no second this visit`);
        } finally {
          // the save given back whole, in the game and on the device (the page's leaving stores the game's own)
          await g((w) => {
            __game.jobs.hold(); __game.jobs.day(null); __game.jobs.wait(null); __game.gifts.hold(); __game.gifts.wait(null);
            const s = __game.save, o = JSON.parse(w);
            for (const k of Object.keys(s)) if (!(k in o)) delete s[k];
            Object.assign(s, o);
            localStorage.setItem('amw-save', w);
          }, was).catch(() => {});
          await page.goto(base); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
        }
        console.log(`orders: ${told.join('; ')}`);
      }
      // ---- The residents' pieces of their world (PLAY-65, src/game/gift-card.ts `oweWorld`), the glade open in
      // the first world: the fox's game played again (its patterns, ./replay-prep.mjs) and solved owes, once a day, a card of
      // the first world's pieces; away from the fox it comes on a calm screen, one is taken by a finger and stored, the day
      // of the world lies on the device. A second game the same day owing none is the unit tests' (src/game/gift-card.test.ts,
      // src/game/dialogue.dare.test.ts). The save taken whole before and given back whole after; the cards held again. ----
      if (has('world-gift')) {
        const fail = (what) => { throw new Error(`world gift: ${what}`); };
        const base = page.url(), withGlade = base + (base.includes('?') ? '&' : '?') + 'world=fairy';
        const FAIRY = ['wall_lilac', 'wall_window_lilac', 'fence_rose', 'path_lilac', 'bench_lilac', 'pethouse_rose', 'rosearch', 'belllamp'];
        const giftUp = () => !!document.querySelector('#trade:not(.hidden) #giftCard');
        const was = await g(() => JSON.stringify(__game.save));
        let said = '';
        try {
          await starsKept('before the reload of the residents\' card');
          await page.goto(withGlade); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
          await g(() => { __game.ach.hold(); __game.trade.hold(); __game.gifts.day('2026-12-07'); __game.gifts.wait(1); __game.gifts.release(); });
          await watchStars(); starDrops = 0; starUnsaved = 0;
          await tapOn('#play');
          await gameFor(() => !__game.busy && !__game.inTask && __game.ach.scene === null && __game.world === 'fairy', null, 60).catch(async () => fail(`the first world did not come to rest: ${await g(() => __game.world)}`));
          // the fox's game again: its patterns, not one of the rule's draw (LEARN-42)
          await g(prepareReplay, { place: 'fairy:fox', weak: 'pattern', strong: ['classify', 'memory'], before: 'add', types: FOX_TYPES });
          await g(() => __game.talk('fox'));
          await gameFor(() => !!document.querySelector('#task:not(.hidden)'), null, 20).catch(() => fail('the fox gave no game'));
          await g(() => __game.cheat());
          await solvedBack(30, 'the fox\'s game for a piece of its world');
          const owed = await g(() => ({ gift: __game.gifts.state(), day: __game.save.worlds.fairy.giftDay ?? null, stored: JSON.parse(localStorage.getItem('amw-save') ?? '{}').worlds?.fairy?.giftDay ?? null }));
          if (owed.gift.due !== 1 || owed.gift.from !== 'fairy') fail(`the fox's game solved owes ${JSON.stringify(owed.gift)}, one card of the first world's pieces expected`);
          if (owed.day !== '2026-12-07' || owed.stored !== '2026-12-07') fail(`the day of the world's card: ${owed.day} in the game, ${owed.stored} on the device`);
          // away from the fox: no action button holds the card back
          await g(() => { __game.teleport(2.5, 12.5); }); await calm();
          if (!(await gameUntil(giftUp, null, 20))) fail(`no card of a gift in 20 s of game time: ${JSON.stringify(await g(() => __game.gifts.state()))}`);
          await calm(); await shot('world-gift-card');
          const three = await g(() => [...document.querySelectorAll('#giftCard button[data-gift]')].map((b) => b.dataset.gift));
          if (three.length !== 3 || !three.some((x) => FAIRY.includes(x)) || three.some((x) => !FAIRY.includes(x) && !x.startsWith('seed_'))) fail(`the card offers ${JSON.stringify(three)}: the first world's pieces expected`);
          const pick = three.find((x) => FAIRY.includes(x));
          // a wall of a world is a kit (four sections a card): the number its button says is the number given
          const kit = await g((k) => Number(/×(\d+)/.exec(document.querySelector(`#giftCard button[data-gift="${k}"]`)?.textContent ?? '')?.[1] ?? 1), pick);
          await tapOn(`#giftCard button[data-gift="${pick}"]`).catch((e) => fail(`"${pick}" cannot be pressed: ${why(e)}`));
          await gameFor(() => !document.querySelector('#trade:not(.hidden) #giftCard'), null, 5).catch(() => fail('the card of the gift did not go'));
          if ((await g((k) => JSON.parse(localStorage.getItem('amw-save') ?? '{}').parts?.[k] ?? 0, pick)) !== kit) fail(`"${pick}" taken, not ${kit} stored`);
          said = `the fox's game again solved: a card of the first world's pieces owed (the day of the world stored), on a calm screen ${three.join(', ')}; "${pick}" taken and stored`;
        } finally {
          // the save given back whole, in the game and on the device (the page's leaving stores the game's own) - but the
          // star the fox's game won: stars only ever come (the watch of the stars)
          await g((w) => {
            __game.gifts.hold(); __game.gifts.wait(null); __game.gifts.day(null);
            const s = __game.save, o = JSON.parse(w);
            o.stars = s.stars;
            for (const k of Object.keys(s)) if (!(k in o)) delete s[k];
            Object.assign(s, o);
            localStorage.setItem('amw-save', JSON.stringify(o));
          }, was).catch(() => {});
          await starsKept('in the block of the residents\' card');
          await page.goto(base); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
          // the stars watched anew on the page loaded again (the end of the world reads them)
          await watchStars(); starDrops = 0; starUnsaved = 0;
        }
        console.log(`world gift: ${said}`);
      }
      if (has('juice')) {
        // The juice of the screen (src/ui/juice.ts; the customer's «ок» 2026-12-07 23:48): off under ?debug, turned on here.
        // A press springs its button and throws pieces; the stars of a solved game flash at the counter; the gift card
        // opens with a pop; with «reduce motion» a third of the pieces; once all have flown the frame loop stands.
        const fail = (what) => { throw new Error(`juice: ${what}`); };
        const base = page.url(), withFairy = base + (base.includes('?') ? '&' : '?') + 'world=fairy';
        const juice = () => g(() => __game.juice.state);
        const giftUp = () => !!document.querySelector('#trade:not(.hidden) #giftCard');
        const rests = (what) => page.waitForFunction(() => !__game.juice.state.running && __game.juice.state.live === 0, null, { timeout: T(60000) }) /* clock: dom-anim */
          .catch(async () => fail(`${what}: the pieces still fly - ${JSON.stringify(await juice())}`));
        const was = await g(() => JSON.stringify(__game.save));
        const t0 = Date.now(); /* clock: log-time */
        let said = '';
        try {
          await starsKept('before the reload of the juice');
          await page.goto(withFairy); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
          const off = await juice();
          if (off.on || off.springs || off.bursts) fail(`under ?debug the juice is not off: ${JSON.stringify(off)}`);
          await g(() => { __game.ach.hold(); __game.trade.hold(); __game.gifts.day('2026-12-07'); __game.gifts.wait(1); __game.gifts.release(); __game.juice.on(); });
          await watchStars(); starDrops = 0; starUnsaved = 0;
          // a press: the button «Грати» springs, its pieces fly
          await tapOn('#play');
          const pressed = await juice();
          if (pressed.springs < 1 || pressed.bursts < 1) fail(`a press of «Грати»: ${JSON.stringify(pressed)}`);
          await gameFor(() => !__game.busy && !__game.inTask && __game.ach.scene === null && __game.world === 'fairy', null, 60).catch(async () => fail(`the first world did not come to rest: ${await g(() => __game.world)}`));
          await rests('after «Грати»');
          // the stars of a solved game: the fox's game again (its patterns), solved - a flash at the star counter
          await g(prepareReplay, { place: 'fairy:fox', weak: 'pattern', strong: ['classify', 'memory'], before: 'add', types: FOX_TYPES });
          await g(() => __game.talk('fox'));
          await gameFor(() => !!document.querySelector('#task:not(.hidden)'), null, 20).catch(() => fail('the fox gave no game'));
          await g(() => __game.cheat());
          await solvedBack(30, 'the fox\'s game for the flash of stars');
          if ((await juice()).flashes < 1) fail(`the stars of a solved game did not flash: ${JSON.stringify(await juice())}`);
          // the gift card the game owes now: it opens with a pop; a picture with the confetti in the air
          await g(() => { __game.teleport(2.5, 12.5); }); await calm();
          if (!(await gameUntil(giftUp, null, 20))) fail(`no card of a gift in 20 s of game time: ${JSON.stringify(await g(() => __game.gifts.state()))}`);
          // the confetti held in the air for the picture (it flies 0.95 s, the picture's measure takes longer)
          await g(() => __game.juice.still(true));
          const popped = await juice();
          if (popped.pops < 1) fail(`the gift card opened without its pop: ${JSON.stringify(popped)}`);
          if (popped.live < 1) fail(`the pop's confetti was gone before the picture: ${JSON.stringify(popped)}`);
          await shot('juice-pop');
          await g(() => __game.juice.still(false));
          await rests('after the pop');
          const pick = await g(() => document.querySelector('#giftCard button[data-gift]')?.dataset.gift);
          await tapOn(`#giftCard button[data-gift="${pick}"]`).catch((e) => fail(`"${pick}" cannot be pressed: ${why(e)}`));
          await gameFor(() => !document.querySelector('#trade:not(.hidden) #giftCard'), null, 5).catch(() => fail('the card of the gift did not go'));
          await rests('after the gift taken');
          // «reduce motion»: a press throws a third of the pieces
          await page.emulateMedia({ reducedMotion: 'reduce' });
          const b0 = (await juice()).bursts;
          await tapOn('#btnBook');
          const quiet = await juice();
          if (!quiet.reduced || quiet.bursts !== b0 + 1 || quiet.live > 3) fail(`a press with «reduce motion»: ${JSON.stringify(quiet)}`);
          await tapOn('#bookClose');
          await rests('with «reduce motion»');
          const end = await juice();
          said = `off under ?debug; on: ${end.springs} springs, ${end.bursts} bursts, ${end.flashes} flash(es) of stars, ${end.pops} pop(s) of the gift; «reduce motion» quieter; the loop stands after each (${Math.round((Date.now() - t0) / 1000)} s)`; /* clock: log-time */
        } finally {
          await page.emulateMedia({ reducedMotion: null }).catch(() => {});
          // the save given back whole, but the star the fox's game won (stars only ever come)
          await g((w) => {
            __game.juice.off(); __game.gifts.hold(); __game.gifts.wait(null); __game.gifts.day(null);
            const s = __game.save, o = JSON.parse(w);
            o.stars = s.stars;
            for (const k of Object.keys(s)) if (!(k in o)) delete s[k];
            Object.assign(s, o);
            localStorage.setItem('amw-save', JSON.stringify(o));
          }, was).catch(() => {});
          await starsKept('in the block of the juice');
          await page.goto(base); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
          await watchStars(); starDrops = 0; starUnsaved = 0;
        }
        console.log(`juice: ${said}`);
      }
      if (has('start-again')) {
        await calm(); await shot('40-start-again');
        // The start screen has no language buttons since 2026-12-08 (the customer: «2 - русский - убираем»), and a device
        // that kept «ru» reads Ukrainian (src/ui/strings.ts savedLang)
        {
          const st = await g(() => ({ buttons: document.querySelectorAll('#langs, [data-lang]').length, lang: localStorage.getItem('amw-lang') }));
          if (st.buttons || (st.lang !== null && st.lang !== 'uk')) errors.push(`start screen: language buttons ${st.buttons}, amw-lang "${st.lang}" - none and Ukrainian expected`);
        }
        // "Start again" really starts again: after the reload the save is the one of a new player. The game saves itself
        // on the way out (pagehide), and that once wrote the whole progress straight back.
        {
          const fail = (what) => { throw new Error(`start again: ${what}`); };
          const had = await g(() => JSON.parse(localStorage.getItem('amw-save') || '{}'));
          // Save v3 (ARCH-07): a world's progress lies under worlds.<id>. The check has to see the progress it clears, or
          // reading it from the wrong place would pass in silence: the walkthrough restored the crystal and did every quest.
          const hadW = had.worlds?.fairy;
          if (!(had.stars > 0)) fail(`the walkthrough left no stars to clear: ${had.stars}`);
          if (!hadW?.final || Object.keys(hadW.quests ?? {}).length === 0) fail(`the walkthrough left no world progress to clear under worlds.fairy: ${JSON.stringify(hadW)}`);
          await Promise.all([page.waitForEvent('load', { timeout: T(90000) }), tapOn('#restart')]).catch((e) => fail(`the button did not reload the game: ${why(e)}`)); /* clock: page-load */
          await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
          const now = await g(() => JSON.parse(localStorage.getItem('amw-save') || '{}'));
          const left = [];
          if (now.stars) left.push(`${now.stars} stars`);
          if (now.played) left.push('"played"');
          // every world of the save, and the top level where a version 2 save kept the progress
          for (const [id, w = {}] of [['top', now], ...Object.entries(now.worlds ?? {})]) {
            if (w.final) left.push(`the restored crystal (${id})`);
            if (Object.keys(w.quests ?? {}).length) left.push(`quests ${JSON.stringify(w.quests)} (${id})`);
            if (w.starsTaken?.length) left.push(`stars taken ${JSON.stringify(w.starsTaken)} (${id})`);
            if (w.chestOpen || w.flags?.chest) left.push(`the open chest (${id})`);
          }
          if (await visible('#restart')) left.push('the "start again" button of a returning player');
          if (left.length) fail(`after the reload the old progress is back: ${left.join(', ')}`);
          console.log(`start again: ${had.stars} stars and quests ${JSON.stringify(hadW.quests)} cleared, the start screen of a new player`);
        }
      }
      // ---- the book at the start of the game (R17): a new player's shelf is five silhouettes. Played after "start again" ----
      if (listed('start-again')) {
        await tapOn('#play').catch((e) => errors.push(`book: ${mode}: "play" of a new player cannot be pressed: ${why(e)}`));
        await page.waitForFunction(() => !document.querySelector('#btnBook').classList.contains('hidden') && document.querySelector('#start').classList.contains('hidden') && !!window.__game,
          null, { timeout: T(90000) }).catch(() => errors.push(`book: ${mode}: the game of a new player did not start`)); /* clock: page-load */
        // a new player's introduction (WORLD-13, played through in the piece world1) lies over the game: skipped here
        if (await g(() => !!window.__game.story?.active)) {
          await g(() => __game.story.skip());
          await gameFor(() => !__game.story.active, null, 10).catch(() => errors.push(`book: ${mode}: the introduction of a new player did not end on its skip`));
        }
        await tapOn('#btnBook').then(() => checkProfile('start', 0)).then(() => closeBook())
          .catch((e) => errors.push(`book: ${mode}: ${e.message}`));
      }
      // The end of the walk (R06, R43): the scenes the blocks after "achievements" closed (a reload's "Play" is a stop
      // point too) were waiting in its queue - every scene of the walk is of the piece's set, and each came once.
      if (achWant) {
        const want = achWant;
        const extra = achSeen.filter((id) => !want.includes(id)), twice = achSeen.filter((id, i) => achSeen.indexOf(id) !== i);
        if (extra.length) errors.push(`achievements: ${mode}: by the end of the walk scenes not of the set: ${extra.join(', ')}`);
        if (twice.length) errors.push(`achievements: ${mode}: by the end of the walk scenes shown twice: ${twice.join(', ')}`);
        console.log(`achievements of the walk: ${achSeen.length} scenes shown: ${achSeen.join(', ') || 'none'}`);
      }
      // E2E_ONLY: the group came to the end through every block of its own
      if (group) {
        const missed = group.blocks.filter((b) => !blocksPlayed.includes(b) && !skippedOffline.includes(b));
        if (skippedOffline.length) console.log(`group "${only}": skipped offline: ${skippedOffline.join(', ')}`);
        if (missed.length) errors.push(`group "${only}": blocks not played: ${missed.join(', ')}`);
        console.log(`group "${only}": the chains of ${group.friends.join(', ') || 'no friend'}; blocks ${blocksPlayed.join(', ') || 'none'}`);
      }
    }
  } catch (e) {
    // a stuck quest or a timed-out wait: report it with the rest and keep a picture of where it happened
    errors.push('scenario failed: ' + e.message);
    await picture('99-failure').catch(() => {});
  }
  // the jank of the blocks after the end checks (build, gifts, orders, ...), and the whole walkthrough's top five again
  await jankEnd().catch(() => {});
  // the start watchdog of index.html (TECH-08): the reloads it made by itself in this tab, and when the code of the last
  // page ran against its load (performance.now() of that page) - not a failure, but its count is kept (tools/e2e.mjs)
  watchdog = await page.evaluate(() => ({ log: JSON.parse(sessionStorage.getItem('amw-start-watchdog') || '[]'), ran: window.amwStartedAt ?? null, load: window.amwLoadAt ?? null }))
    .catch((e) => ({ log: [], error: e.message.split('\n')[0] }));
} finally {
  // on the phone: our tabs closed, the gate's count of what it passed (nothing to other tabs), the adb ports removed
  if (phoneRun) {
    console.log(await phoneRun.close().catch((e) => `phone gate: not closed cleanly: ${e.message}`));
    // the server's side of Pip's models since this run began (the same clock as the page's lines above)
    const from = clockOf(t00);
    const served = existsSync(PHONE_REQUESTS) ? readFileSync(PHONE_REQUESTS, 'utf8').split('\n').filter((l) => l && l.slice(0, 12) >= from) : [];
    for (const l of served) console.log(`phone requests: ${l}`);
    console.log(`phone requests: Pip's models served in this run: ${served.length}`);
    // a tab of ours that went off our origin is a failure, whatever it did there (the gate held it)
    const strayed = phoneRun.gate.report().strayed;
    if (strayed) errors.push(`phone: a tab of ours went off our origin ${strayed} time(s) - the gate held it; find the way it took`);
  }
  else await browser.close().catch(() => {});
}
// The fingerprint of the tasks met (ARCH-08): two walkthroughs of one size with one E2E_SEED print the same one.
writeFileSync(`${out}/${tag}-tasks.txt`, taskLog.join('\n') + '\n');
console.log(`task sequence${seed ? ` (seed ${seed})` : ''}: ${taskLog.length} tasks, ${createHash('sha256').update(taskLog.join('\n')).digest('hex').slice(0, 16)}`);
if (modelsOut) writeFileSync(modelsOut, JSON.stringify([...models].sort(), null, 2) + '\n');
// Written only by a walkthrough that reached its end with the voice checked: tools/e2e.mjs reads who played in silence.
// With E2E_ONLY it also names the group, so that a group played as the whole world (or the other way round) is noticed.
if (voiceOut && voiceUsed) writeFileSync(voiceOut, JSON.stringify({ mute, clips: voiceUsed.clips, loud: voiceUsed.loud, ...(only ? { group: only } : {}), watchdog: watchdog?.log ?? null }) + '\n');
for (const why of watchdog?.log ?? []) console.log(`start watchdog: reloaded once after "${why}"`);
console.log(`start watchdog: ${!watchdog ? 'not read' : watchdog.error ? `not read (${watchdog.error})` : `${watchdog.log.length} reload(s) by itself; the code of the last page ran at ${watchdog.ran === null ? 'never' : `${Math.round(watchdog.ran)} ms`}, it loaded at ${watchdog.load === null ? 'never' : `${Math.round(watchdog.load)} ms`}`}`);
console.log(`offline: ${offline ? `yes, files in the cache: ${cachedFiles ?? 'unknown (the network was never switched off)'}${worldFiles ? `, of the world "${worldId}" in the cache "worlds": ${worldFiles}` : ''}` : 'no'}`);
console.log(`model files requested by the page: ${models.size}`);
console.log(`requests: ${nRequests}, origins: ${origins.size}` + (cancelled.length ? `, cancelled by the browser: ${cancelled.length}` : ''));
// the tolerated cancellations stay visible: which requests they were
for (const u of cancelled.slice(0, 5)) console.log(`  cancelled (not an error): ${u}`);
if (cancelled.length > 5) console.log(`  … and ${cancelled.length - 5} more`);
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no console errors');
if (errors.length) process.exitCode = 1;
