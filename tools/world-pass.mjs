// The walkthrough every world of the registry shares (ARCH-16): tools/shot.mjs calls `playWorld` for E2E_WORLD=<id>.
// The world is played from its entry to its finale by its description alone - window.__game.items (src/game/describe.ts):
// the chains of its characters, its secrets, the parts of the artifact that lie in it, its cutscenes, its tour, its pet,
// its finale. Nothing here is written for a world: no id of a world, of a character or of an item, no place. What to do,
// where and in which order is read from the description; what the caller hands in is the page, the helpers of
// tools/shot.mjs (pictures with the layout check, taps, the checks of the voice) and the save the world starts from.
//
// The pass, step by step:
//   1. the start screen: a picture, the links;
//   2. the description before "play": of the one shape, nothing lacking of the world template (window.__game.missing -
//      a point that is not there fails with the number and the name of its row of docs/13-worlds.md), nothing that
//      disagrees with what the world declares (window.__game.itemProblems), nothing done or on in a world not entered
//      yet; the line "plan of the world …" is printed;
//   3. "play", pressed once the service worker has taken the page (a clip of the bank asked for before that is not
//      kept, and the check of the bank at the end needs one kept): a line or an item of the description comes up, the save has the world's own part, the part of the world
//      it started with is untouched; from here the stars are watched in every frame (never down, stored at once);
//   4. the items, one after another (`nextStep`): what is on by itself first, then the first undone one whose `after`
//      is done. Each is done the way its `how` says (`planFor`):
//        act  - stand at `at`, the action button must show, press it;
//        walk - stand at `at`;
//        auto - it starts by itself: wait for it to be on;
//        tap  - a tap in the middle of the screen (after standing at `at`, or once it is on by itself);
//      then it is driven to its end: a panel task is pictured, its question checked and solved (__game.cheat), a task
//      of the world itself is solved the same way, the card of a part is pictured and closed, what plays is waited for
//      by its `active`. A task played in the world (PLAY-01) on a step the chain names in `inWorld` is played through
//      the debug door of the task (__game.worldTask, src/game/worldtasks/core.ts), whatever its kind, in the steps of
//      WORLD_TASK_STEPS: a) it is open, waiting, with no mistake and no hint (a card there instead fails); b) three wrong
//      moves (LEARN-10), each counted, "try again" and the hint said by their clips, back to waiting on its rung (1, 2, 3;
//      fewer only for a kind whose `mistakes` of the door says so, with its reason in the code); a kind that keeps its
//      middle (the gingerbread house, WORLD-21) is then played to about its half (`half` of the door) - those right
//      moves are its middle, kept in the save at once; c) closed - nothing more is recorded (the world's part of the
//      save in memory and stored, the stars, the skills: as at its opening, or as its middle left them), the heroine
//      walks; d) the action again opens the same task anew (one that opens where she goes - the sea's lock at the gate,
//      the house - after the world's move brings her there, a step away first), in the middle she left it in; e)
//      solved - the step is stored, 3 stars, one task more in one skill (in none for a step the chain names in
//      `noSkill`), the skill named in the log and in the report (`worldSkills`). A task in the world on a step `inWorld` does not name fails with the id of the chain. An item that does not get done fails with its id: the action tried twice with its mark in
//      the save unchanged, no action button at its place, no start, or `active` that never ends. Once, before the first
//      item, the order is tried: at the place of an item that comes after an undone one nothing can be done yet;
//   5. the end: every item done, each mark in the stored save under the id of its item, every step a chain names in
//      `inWorld` met and played as a task in the world, the book (a part for every
//      chain, lit for the chains done), the voice (no line left to the synthesizer, the planner turned away only what
//      it may), the frame counter;
//   5b. rounds: TRAVEL_ROUNDS times to the hub and back, the pet of the world walking after her; the geometries and the
//      textures the renderer holds in the world may not grow with every round after the first (`travelProblems`);
//   6. a reload: every item still done, the progress under worlds.<id>, the part of the world the save started with
//      exactly as it was; "start again" clears every world.
// Every picture is taken with `shot` of tools/shot.mjs: it is the layout check of the screen it shows.
//
// Waiting: nothing here pauses by the clock. What the game does in its own time is waited for in seconds of the game's
// clock (`gameUntil` of tools/game-wait.mjs, handed in by tools/shot.mjs: a slow machine counts __game.time slower than
// the clock, and a game that stands still fails at once). The clock counts only where it is the right measure, each
// such line with its reason, `/* clock: <key> */` (tools/clock-waits.mjs): a page that loads, a tap that reaches its
// handler, the panel of a task (it runs its show and its closing on the browser's timers), the watchdog of an item,
// the times printed to the log.
//
// Environment (read here; tools/worlds.mjs sets both for the probe world):
//   E2E_WORLD_NEED=one|grey|template   how many items of a kind the description must have: "one" - one of every kind,
//                                 enough for a test world; "grey" - what a grey build has (WORLD-12): the chains, the
//                                 parts in the world, the tour and the finale of the template, no secret, pet or
//                                 cutscene yet; "template" (default) - the numbers of the world template
//   E2E_WORLD_OUT=<file>          write the report of a pass that came to its end: the world, the size, was the page
//                                 online, the items and the order they were done in
import { writeFileSync } from 'node:fs';
import { passPrologue } from './shot-prologue.mjs';
import { checkCanvasText } from './canvas-text.mjs';
import { PAGE_CALL_MS, answers, machineNow } from './game-wait.mjs';
import { greenSumDay } from './green-day.mjs';

/** The kinds of the items of a description (src/game/world.ts `WorldItemKind`). */
export const ITEM_KINDS = ['chain', 'secret', 'part', 'scene', 'flyover', 'pet', 'finale'];
/**
 * The kinds no point of the template asks for (src/game/describe.ts OPTIONAL_KINDS): the easel (PLAY-29) and the place
 * of the world's potion (part C2b of the cauldron, only while the places are on: 4b' below). The easel's picture
 * is whole only once the pieces found in the world are set on it, and this pass looks for no find: it comes to the
 * easel once every other item is done, sees its card open and closes it.
 */
export const OPTIONAL_KINDS = ['easel', 'potion'];
/** Every kind a description may hold (src/game/world.ts `WorldItemKind`): the template's and the optional ones. */
export const ALL_KINDS = [...ITEM_KINDS, ...OPTIONAL_KINDS];
/** What moves an item on (src/game/world.ts `WorldItem.how`). */
export const HOWS = ['act', 'walk', 'tap', 'auto'];
/** What a test world needs of the world template: one item of every kind (the argument of window.__game.missing). */
export const ONE_OF_EACH = Object.fromEntries(ITEM_KINDS.map((k) => [k, 1]));
/**
 * What a grey build needs (WORLD-12): the characters and their chains, the parts of the artifact in the world, the tour
 * and the finale as the template counts them; the secrets, the pet and the cutscenes come after the customer took it.
 */
export const GREY_BUILD = { chain: 5, part: 2, flyover: 1, finale: 1, secret: 0, pet: 0, scene: 0 };

/**
 * px: the smallest thing a finger takes on the screen (the norm of the project; the interface's buttons keep it): a
 * thing of a task in the world whose kind gives its size (`r` of the door's targets) is measured on the screen by it.
 */
export const MIN_TAP_PX = 48;

/**
 * Whether what a rung lights can be read from the door's targets `all`: a task shows no thing to tap while it plays a
 * move of its own (the cloud bridge's hop back after a wrong cloud, src/game/worldtasks/clouds.ts `busy`) - an empty list
 * then is no reading. The walkthrough waits for the things to come back (in game time) before it reads (the gate of
 * 74aac8cd: a slow runner read the cloud bridge mid-hop - «the third rung lights nothing»).
 */
export const litReadable = (all) => Array.isArray(all) && all.length > 0;

/**
 * What a rung of the hint lights (LEARN-10), by the door's targets `all` - [{ right, lit }]: on rung 1 nothing (the way,
 * not the answer), on rung 3 something and only right things (the answer); rung 2 shows the solution its own way. A kind
 * that does not say what it lights (`lit` null) is a problem on every rung.
 */
export function litProblems(all, rung) {
  // an empty list is no reading (litReadable): on the third rung it is a problem all the same - the walkthrough waits
  // for the things to come back before it reads, so an empty list here is a task that never shows them again
  if (!litReadable(all)) return rung === 3 ? ['no thing to tap is shown to read what the third rung lights'] : [];
  if (all.some((t) => t.lit === null || t.lit === undefined)) return ['the kind does not say what its hint lights (lit of its targets)'];
  const lit = all.filter((t) => t.lit);
  if (rung === 1 && lit.length) return [`the first rung lights ${lit.length} thing(s) to tap - it gives the answer away`];
  if (rung === 3 && !lit.length) return ['the third rung lights nothing to tap - the cat says "what glows" over a still task'];
  if (rung === 3 && lit.some((t) => !t.right)) return ['the third rung lights a wrong thing'];
  return [];
}

/**
 * In the page (page.evaluate): where the cat's bubble lies over the open task in the world - the bubble's box on the
 * screen, and each thing to tap (the door's targets) and each point of what is to be seen besides (WorldTaskShow.shown:
 * its middle and its top edge) projected by the game's camera. null: no task open, or a page without the game's camera.
 */
export function bubbleOverTask() {
  const G = window.__game;
  if (!G?.THREE || !G.camera || !G.worldTask) return null;
  const t = G.worldTask.targets(), V = G.THREE.Vector3, b = document.getElementById('bubble');
  if (!t) return null;
  const r = b && !b.classList.contains('hidden') ? b.getBoundingClientRect() : null;
  const px = (p) => { const s = p.project(G.camera); return { x: (s.x * 0.5 + 0.5) * innerWidth, y: (-s.y * 0.5 + 0.5) * innerHeight }; };
  return {
    bubble: r ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom } : null, line: G.line ?? null,
    taps: t.all.map((o) => ({ ...px(new V(...o.pos)), right: o.right })),
    seen: (G.worldTask.shown?.() ?? []).flatMap((o, i) => [{ ...px(new V(...o.pos)), i, edge: 'middle' }, { ...px(new V(o.pos[0], o.pos[1] + o.r, o.pos[2])), i, edge: 'top edge' }]),
  };
}

/**
 * The cat's bubble over a task in the world (claim 3 of 2026-12-04: it hid the example over Lazur's clouds on a phone
 * held sideways, and half the number over the shells' gate on the second rung): a thing to tap or a point of what is to
 * be seen under the bubble's box is a problem, named. `c` - what bubbleOverTask gave; null or no bubble - nothing to say.
 */
export function bubbleProblems(c) {
  if (!c?.bubble) return [];
  const b = c.bubble, under = (a) => a.x >= b.left && a.x <= b.right && a.y >= b.top && a.y <= b.bottom;
  const line = c.line ? ` ("${c.line}", down to y ${Math.round(b.bottom)})` : ` (down to y ${Math.round(b.bottom)})`;
  return [
    ...c.taps.filter(under).map((a) => `the bubble${line} lies over a ${a.right ? 'right' : 'wrong'} thing to tap at ${Math.round(a.x)}, ${Math.round(a.y)}`),
    ...c.seen.filter(under).map((a) => `the bubble${line} lies over the ${a.edge} of thing ${a.i + 1} to be seen at ${Math.round(a.x)}, ${Math.round(a.y)}`),
  ];
}

/**
 * What may stand on the place of a task in the world (`__game.worldTask.inside()`, src/game/worldtasks/blockers.ts insideOf)
 * besides the task's own unnamed pieces (`Mesh#…`: a task's group names none, a thing of the world is named): its name,
 * and why. Anything else there is a thing of the world on the task - the owl tree's hollow over Mudrena's steps, a tree
 * on Mertsal's clock and on Veterok's map of the winds (2026-12-04).
 */
export const ON_THE_PLACE = {
  'castle-doors': 'the gate of Pantsyr\'s lock: the nests of the shells are set in it (src/game/worldtasks/lock.ts)',
  'tyanuchka-scales': 'Tyanuchka\'s scales are the task itself, drawn by the Sweet Land (src/worlds/sweet/scales.ts)',
  'leleka-scales': 'Leleka\'s scales with the feed are the task itself, drawn by the reserve (src/worlds/reserve/scales.ts)',
  'whose-cards': 'the cards of «Чий це слід?» are the task itself (src/game/worldtasks/whose.ts)',
  'rink-field': 'the ice field of Kovzanchyk\'s rink is the task itself (src/game/worldtasks/rink.ts)',
  'kakao-bridge-tiles': 'the tiles of Kakao\'s bridge are the task itself, drawn by the Sweet Land (src/worlds/sweet/bridge.ts)',
  'cloud-rails (copies)': 'the rails of the bridge Lazur\'s clouds are laid in: they stand along its edges, low, under the clouds',
  'fireflies (copies)': 'an effect: the little lights flying about the Owl glade, too small to hide a thing',
  'water-motes (copies)': 'an effect: the motes drifting in the water of the sea, too small to hide a thing',
  'hero-prints (copies)': 'the prints of the heroine and the cat: dents flat on the ground, hiding nothing (src/game/hero-prints.ts)',
  'Root_Scene (extra/mushking)': 'the mushroom king who asks for the stones: he stands at the far end of the crossing, out of the frame (src/worlds/fairy/index.ts STONES_AT)',
  // the living things of the air: where one is depends on the moment of the look - one flew over the unicorn's glade in the
  // published run of 9241342b and not in its gates (desktop world1u, 2026-12-16). No thing of the world: it flies on.
  'butterflies (copies)': 'a living butterfly of a meadow, flying by: it hides nothing for long (src/game/butterflies.ts)',
  'forest-summer-dragonflies (copies)': 'the summer dragonflies darting over the stream (src/worlds/forest/summer-things.ts)',
  'sweet-butterfly (copies)': 'a living butterfly of the Sweet Land, flying by (src/worlds/sweet/creatures.ts)',
  'sweet-bird (copies)': 'a living bird of the Sweet Land, flying by (src/worlds/sweet/creatures.ts)',
  'sky-bird (copies)': 'a living bird of the sky islands, circling (src/worlds/sky/creatures.ts)',
  'reserve-creatures:gull (copies)': 'a living gull of the reserve, flying by (src/worlds/reserve/creatures.ts)',
  'reserve-creatures:lark (copies)': 'a living lark of the reserve, flying by (src/worlds/reserve/creatures.ts)',
};

/** The things of the world on the place of a task (`list` - [{ name, lines }] of insideOf), named; null - nothing to say. */
export function insideProblems(list) {
  return (list ?? []).filter((x) => !/^Mesh#/.test(x.name) && !(x.name in ON_THE_PLACE)).map((x) => `${x.name} (${x.lines} mesh${x.lines === 1 ? '' : 'es'}) stands on the place of the task`);
}

/** The things of a task in the world smaller on the screen than a finger: `seen` - [{ px, right }] (the diameter in px). */
export function tapSizeProblems(seen) {
  return seen.filter((t) => t.px !== null && t.px < MIN_TAP_PX).map((t) => `a ${t.right ? 'right' : 'wrong'} thing ${Math.round(t.px)} px across, under ${MIN_TAP_PX}`);
}

/**
 * What stands between the camera and a task in the world once the camera is in its frame (`__game.worldTask.blockers()`,
 * src/game/worldtasks/blockers.ts): each is a problem, named. The hull of the sunken ship once hid half of Pantsyr's
 * shell (2026-11-27). null (no task open, or a game without the door) - nothing to say.
 */
/**
 * The worlds whose tasks in the world must be seen whole (blockerProblems): the others only log what stands in the way
 * until each is looked into (2026-11-27, the lead: one world at a time). All the published worlds are seen whole (their
 * walkthroughs of 2026-11-27); the first world is checked by its own scenario (tools/shot.mjs).
 */
export const SEEN_WHOLE = ['forest', 'sea', 'sweet', 'sky'];
export function blockerProblems(list) {
  return (list ?? []).map((b) => `"${b.name}" stands between the camera and the task (${b.lines} of its lines to the things to tap)`);
}
/** The seasons the step 5c can play, in the order it plays them. */
export const CHECKED_SEASONS = ['winter', 'spring', 'summer', 'autumn'];

/**
 * A season of a world as its check declares it (step 5c), judged. Without the two optional fields: the winter has snow on
 * the shaders (no other season does), and what the request made stands in the one mesh of the season's pack
 * (`<season>-pack` grows). `snowless` (a place no snow falls on - under water, among clouds): no snow in the winter
 * either. `mesh`: what was made is a mesh of its own of that name - not there before the request, there after it.
 */
export function seasonEntryProblems(season, want, seen) {
  const out = [];
  if (seen.now !== season) out.push(`the world shows "${seen.now}", not the ${season}`);
  if (season !== 'winter' || want.snowless) { if (seen.uSnow !== 0) out.push(`the snow of the shaders is ${seen.uSnow} where there is none`); }
  else if (!(seen.snow > 0)) out.push(`the winter with ${seen.snow} materials under snow`);
  if (want.mesh) { if (seen.mesh) out.push(`"${want.mesh}" stands before the request`); }
  else if (!seen.pack) out.push(`no "${season}-pack" in the scene`);
  return out;
}

/**
 * The pack of the seasons brought before a season is judged (step 5c). `ask()`: the game's own `ensure` - { state, why
 * (src/game/pack-load.ts), before (the state it was asked in), ms }. A try that ends without the pack is told with its
 * reason by `tell` and asked again after `pause`, as the game asks again at its next arrival: once on the Mac (1 run of
 * 15, 2026-12-12, on a loaded machine) the first try ended "absent" with no request failed, and the pass could not say
 * why. null - the pack is here; else what to fail with: every try's reason.
 */
export async function bringSeasonPack(ask, pause, tell, tries = 3) {
  const said = [];
  for (let n = 1; n <= tries; n++) {
    const r = await ask();
    if (r.state === 'ready') return null;
    said.push(`try ${n}: ${r.state} (why: ${r.why ?? 'none'}, asked while ${r.before}, ${Math.round(r.ms)} ms)`);
    tell(`the pack of the seasons did not come, ${said.at(-1)}`);
    if (n < tries) await pause();
  }
  return said.join('; ');
}

/** Whether the cat greets the season of a check with a word of its own to be waited for: not with `word: false` (the summer). */
export const awaitsSeasonWord = (want) => want.word !== false;

export function seasonMadeProblems(want, before, after) {
  if (want.mesh) return after.mesh ? [] : [`entered again, "${want.mesh}" is not there`];
  return after.pack > before.pack ? [] : [`entered again, the pack has ${after.pack} vertices, as many as with nothing made (${before.pack})`];
}

/**
 * The hub settled (a page function, for page.evaluate / waitForFunction): she is in the hub, free, and nothing of its entry
 * is still to come - the arches that wake have woken, Pip is not met now nor waiting to be (his first meeting starts the
 * frame she is free), his airship not on its way, the final chapter at the Tree not due or played. The first entry plays
 * the tour, the arches waking and Pip's meeting one after another, the heroine free for ONE frame between them: a wait for
 * the hub by `!busy` alone caught that frame on a slow runner, she was stood by the stump, and the arches and Pip took the
 * bear's dance away (the gate of 43d2c19c, 2026-12-05). Every wait of the walkthroughs for the hub before an action is this
 * one (tools/world-pass.test.mjs holds it).
 */
export function hubSettled() {
  const G = window.__game, h = G?.world === 'hub' && !G.transitioning ? G.hub : null;
  if (!h || G.busy) return false;
  const w = h.wake(), p = h.pip?.(), f = G.final;
  const woken = w.shelves.length === 0 || (w.t >= 1 && !w.on);
  const pip = !p || (!p.meeting && !p.airship && (p.met || !p.shown));
  const chapter = !f || !f.due() || f.state()?.phase === 'done';
  return woken && pip && chapter;
}
/** What the hub is doing now, for the line of a wait for it that failed (`hubSettled`). */
export function hubNow() {
  const G = window.__game, h = G?.world === 'hub' ? G.hub : null;
  return { world: G?.world ?? null, transitioning: !!G?.transitioning, busy: !!G?.busy, waking: h ? h.wake() : null, pip: h?.pip?.() ?? null, chapter: G?.final?.state?.()?.phase ?? null };
}

/** Seconds of game time: after a teleport the action button on the screen is the one of the new place. */
export const SETTLES = 0.2;
/** Seconds of game time in which the game answers an action (a press, a tap, standing at a place). */
export const REACTS = 3;
/** Seconds of game time in which an item that plays by itself starts. */
export const STARTS = 20;
/** Seconds of game time in which the world opens after "play": its first line, or an item that plays by itself. */
export const OPENS = 20;
/** The magic a chain done adds (WORLD-09, src/game/magic.ts PART_MAGIC): the artifact restored brings it to 1. */
export const PART_MAGIC = 0.16;

/** Seconds of game time an item may stay on (a cutscene, the tour, the finale), or the game may hold the controls. */
export const PLAYS = 180;
/**
 * The guard of one item of the description (`drive`): E2E_STUCK_MS (240 s) counts the game's time - what an item does
 * goes on in it - and this many times E2E_STUCK_MS of the clock end an item whose game time crawls without end. Until
 * 2026-12-06 the clock alone: on a loaded Mac the chain of Khvylia, 106 s on the runner, was cut at its 240 s of the clock
 * while every wait inside it was still in its own game time. A game that stands still fails at once in those waits
 * (tools/game-wait.mjs STALL_MS). The limits of the walkthroughs of whole worlds (PASS_TIMEOUT_MS, 28-37 min) are longer
 * than this ceiling (16 min); a shorter walkthrough (the probe world's, 10 min) ends on its own limit first.
 */
export const STUCK_CEILING = 4;
/** How many times in a row the action of an item may leave its mark as it was before the item counts as not done. */
export const TRIES = 2;
/** The lines the planner of spoken lines may turn away in this pass (src/core/voice.ts). */
export const MAY_DROP = ['go_next'];

/**
 * E2E_WORLD_NEED: { need, label } - the argument of window.__game.missing (undefined: the numbers of the template) and
 * the words for the log - or { error }.
 */
export function readNeed(text) {
  if (text === '' || text === 'template') return { need: undefined, label: 'the numbers of the world template' };
  if (text === 'one') return { need: ONE_OF_EACH, label: 'one item of every kind' };
  if (text === 'grey') return { need: GREY_BUILD, label: 'what a grey build has (WORLD-12)' };
  return { error: `bad E2E_WORLD_NEED="${text}": expected "one" (one item of every kind), "grey" (a grey build) or "template" (the numbers of the world template)` };
}

/**
 * What is wrong with the description of a world as window.__game shows it: `seen` is { items, missing, problems } -
 * `__game.items`, `__game.missing(need)` and `__game.itemProblems`. The items must be a list of plain values of the one
 * shape; the game itself must find nothing lacking of the world template and nothing that disagrees with what the
 * world declares. Returns the problems, [] when it is right.
 */
export function descriptionProblems(seen) {
  const { items } = seen;
  if (!Array.isArray(items)) return [`window.__game.items is ${items === null ? 'null: the world hands in no description' : typeof items}, expected the list of its items`];
  const out = [];
  const point = (p) => p === null || (typeof p === 'object' && Number.isFinite(p.x) && Number.isFinite(p.z));
  for (const [n, i] of items.entries()) {
    const wrong = [];
    if (!i || typeof i !== 'object') { out.push(`the item ${n} is ${JSON.stringify(i)}, not an item`); continue; }
    if (!ALL_KINDS.includes(i.kind)) wrong.push(`kind ${JSON.stringify(i.kind)}`);
    if (typeof i.id !== 'string' || !i.id) wrong.push(`id ${JSON.stringify(i.id)}`);
    if (!point(i.at)) wrong.push(`at ${JSON.stringify(i.at)}`);
    if (!HOWS.includes(i.how)) wrong.push(`how ${JSON.stringify(i.how)}`);
    if (!Array.isArray(i.after) || i.after.some((a) => typeof a !== 'string')) wrong.push(`after ${JSON.stringify(i.after)}`);
    if (i.inWorld !== undefined && (i.kind !== 'chain' || !Array.isArray(i.inWorld) || i.inWorld.some((k) => !Number.isInteger(k) || k < 0))) wrong.push(`inWorld ${JSON.stringify(i.inWorld)}`);
    // the steps written to no skill are steps played in the world
    if (i.noSkill !== undefined && (i.kind !== 'chain' || !Array.isArray(i.noSkill) || i.noSkill.some((k) => !(i.inWorld ?? []).includes(k)))) wrong.push(`noSkill ${JSON.stringify(i.noSkill)}`);
    if (typeof i.done !== 'boolean') wrong.push(`done ${JSON.stringify(i.done)}`);
    if (typeof i.active !== 'boolean') wrong.push(`active ${JSON.stringify(i.active)}`);
    if (wrong.length) out.push(`the item ${n} ("${i.id}") is not of the shape of an item: ${wrong.join(', ')}`);
  }
  if (!Array.isArray(seen.missing)) out.push(`window.__game.missing() answered ${JSON.stringify(seen.missing)}, expected a list`);
  else for (const m of seen.missing) out.push(`the description lacks a point of the world template: ${m}`);
  if (!Array.isArray(seen.problems)) out.push(`window.__game.itemProblems is ${JSON.stringify(seen.problems)}, expected a list`);
  else for (const p of seen.problems) out.push(`the description disagrees with what the world declares: ${p}`);
  return out;
}

/**
 * The mark of an item in a world's part of the save (`world`: worlds.<id>, null when there is none): { where, value,
 * set }. The id of an item is the name of its mark - the flag `id`; a chain - quests[id] (a step or more); the
 * finale - `final`.
 */
export function markOf(item, world) {
  if (item.kind === 'chain') { const value = world?.quests?.[item.id]; return { where: `quests.${item.id}`, value, set: Number(value) > 0 }; }
  if (item.kind === 'finale') { const value = world?.final; return { where: 'final', value, set: value === true }; }
  const value = world?.flags?.[item.id];
  return { where: `flags.${item.id}`, value, set: value === true };
}

/**
 * The marks of the items in the stored save. An item that says "done" without its mark, or has the mark and says "not
 * done", is a problem: its `done` does not read the save, and would not survive a reload. (A chain has its mark from
 * its first step on and is done with its last.) Returns the problems, [] when they agree.
 */
export function marksProblems(items, world) {
  const out = [];
  for (const i of items) {
    const m = markOf(i, world);
    if (i.done && !m.set) out.push(`the item "${i.id}" (${i.kind}) is done, but its mark "${m.where}" is ${JSON.stringify(m.value)} in the stored save`);
    if (!i.done && m.set && i.kind !== 'chain') out.push(`the item "${i.id}" (${i.kind}) is not done, but its mark "${m.where}" is set in the stored save`);
  }
  return out;
}

/**
 * The item to do next, by the description alone: the first one of the list that is not done and comes after nothing
 * undone (`after` sets the order, the rest goes in the order of the list). Returns the item; null when every item is
 * done; { stuck: [ids] } when none of the undone ones can be done - each waits for an item that is not done, or not there.
 */
export function nextItem(items) {
  const undone = items.filter((i) => !i.done);
  if (!undone.length) return null;
  const done = (id) => items.find((i) => i.id === id)?.done === true;
  return undone.find((i) => i.after.every(done)) ?? { stuck: undone.map((i) => i.id) };
}

/**
 * How the pass does an item: { steps } - what it does, in order - or { error } for an item its description does not
 * let it do. The steps: 'started' - the item starts by itself, wait for it to be on; 'stand' - stand at `at`;
 * 'button' - the action button must show; 'press' - press it; 'tap' - tap the middle of the screen; 'over' - drive it
 * to its end (tasks, cards, what plays) until it is done. An item that is on already is only driven to its end; one
 * moved on by a tap is tapped first.
 */
export function planFor(item) {
  if (item.active) return { steps: item.how === 'tap' ? ['tap', 'over'] : ['over'] };
  if (item.how === 'auto') return { steps: ['started', 'over'] };
  if (item.how === 'tap') return { steps: item.at ? ['stand', 'tap', 'over'] : ['started', 'tap', 'over'] };
  if (!item.at) return { error: `it is done by "${item.how}" and has no place (at) to do it at` };
  if (item.how === 'act') return { steps: ['stand', 'button', 'press', 'over'] };
  if (item.how === 'walk') return { steps: ['stand', 'over'] };
  return { error: `this pass cannot do an item by "${item.how}"` };
}

/**
 * What the pass does now: { end } - every item is done and nothing is on; { item, steps } - the item and how
 * (`planFor`): the one that is on by itself comes first, whatever the order, then `nextItem`; { item, error } - the
 * item cannot be done by its description; { item, again } - the next item is one the pass has done already (`did`:
 * the ids): it does not stay done; { stuck: [ids] }.
 */
export function nextStep(items, did = []) {
  const on = items.find((i) => i.active);
  const next = on ?? nextItem(items);
  if (!next) return { end: true };
  if (next.stuck) return next;
  if (!on && did.includes(next.id)) return { item: next, again: true };
  return { item: next, ...planFor(next) };
}

/** The items that cannot be done yet: not done, with a place, after an item that is not done (or is not there). */
export function heldBack(items) {
  const done = (id) => items.find((i) => i.id === id)?.done === true;
  return items.filter((i) => !i.done && i.at && !i.after.every(done));
}

/** An item in the words of a failure: its id, its kind, how and where it is done. */
export function itemName(item) {
  const m = (v) => Math.round(v * 100) / 100;      // a place worked out by the game (-0.6000000000000001) reads as -0.6
  return `the item "${item.id}" (${item.kind}, done by "${item.how}"${item.at ? ` at ${m(item.at.x)},${m(item.at.z)}` : ''})`;
}

/** The line of the plan: what the pass is going to do, read from the description. */
export function planLine(worldId, items, label) {
  const one = (i) => `${i.kind} ${i.id} (${i.how}${i.after.length ? `, after ${i.after.join(' ')}` : ''})`;
  return `plan of the world "${worldId}": ${items.length} items of its description - ${items.map(one).join(', ')}; the world template asks for ${label}`;
}

/**
 * The save right after "play" (`stored`: the stored save): the world played has its part, the parts of the worlds the
 * save started with (`kept`: { id: part }) are as they were, the stars too. Returns the problems, [] when it is right.
 */
export function startProblems(stored, worldId, kept, stars) {
  const out = [];
  if (!stored.worlds?.[worldId]) out.push(`the game does not play it: the save has no worlds.${worldId} after "play" (worlds: ${Object.keys(stored.worlds ?? {}).join(', ') || 'none'})`);
  for (const [id, was] of Object.entries(kept)) {
    if (JSON.stringify(stored.worlds?.[id]) !== JSON.stringify(was)) out.push(`worlds.${id} changed at the start: ${JSON.stringify(stored.worlds?.[id])}, was ${JSON.stringify(was)}`);
  }
  if (stored.stars !== stars) out.push(`the save starts with ${stored.stars} stars, not the ${stars} it was given`);
  return out;
}

/** The book (`book`: { parts, got, stars, stats }): a part for every chain, lit for every chain done, the stars of the save. */
export function bookProblems(book, chains, chainsDone) {
  const out = [];
  if (book.parts !== chains) out.push(`${book.parts} parts for ${chains} characters`);
  if (book.got !== chainsDone) out.push(`${book.got} parts lit, ${chainsDone} chains done`);
  if (!book.stats.includes(String(book.stars))) out.push(`the stars ${book.stars} are not in "${book.stats}"`);
  return out;
}

/**
 * The voice at the end (`voice`: { synth, dropped, later }): the lines left to the synthesizer, the ones the planner
 * turned away without a reason, and the words of events that were never said - they wait for a quiet moment (VOICE-17,
 * src/core/voice.ts `sayLater`), and one that waited its whole life (`later.expired`) or gave its place to a newer one
 * (`later.crowded`) was lost: the numbers of the queue are wrong, or something holds the heroine too long. A word of
 * something that lasts whose subject ended while it waited (`later.stale`: she walked away from the place of a potion)
 * is no loss - its owner asks for it again. A build without the queue hands in no `later`. `voice.laterBy` (`laterBy`
 * below) names, for each lost word, the item of the world by whose end it was lost.
 */
export function voiceProblems(voice, mayDrop = MAY_DROP) {
  const out = [];
  if (voice.synth.length) out.push(`no recorded clip for: ${voice.synth.join(' ')} (python3 tools/gen_voice.py)`);
  const lost = [...new Set(voice.dropped)].filter((id) => !mayDrop.includes(id));
  if (lost.length) out.push(`the planner turned away lines the scenario gives no reason for: ${lost.join(' ')}`);
  const by = (list, i) => (voice.laterBy?.[list]?.[i] ? ` (by the end of ${voice.laterBy[list][i]})` : '');
  // a word asked again at every frame she stays near its subject (regrow_hi, src/game/collect-items.ts): waiting out its life is no
  // loss, the next asking says it - the piece collect plays that it is said
    const unsaid = [...(voice.later?.expired ?? []).map((id, i) => [id, i]).filter(([id]) => !mayLapse(id, voice.lines)).map(([id, i]) => `${id} waited too long${by('expired', i)}`), ...(voice.later?.crowded ?? []).map((id, i) => `${id} was crowded out${by('crowded', i)}`)];
  if (unsaid.length) out.push(`words of events never said: ${unsaid.join('; ')}`);
  return out;
}
/** The words asked again at every frame she stays near their subject: waiting out their life is no loss (the walkthrough of the whole session reads the same list). */
export const ASKED_AGAIN = new Set(['regrow_hi']);
/**
 * The main hint «where next» (go_next, src/game/dialogue.ts) and the cat's word of the boost (cat_boost, src/game/boost.ts: asked again
 * at every frame until told, so a chain of talks that holds the quiet moment for its 30 s only delays it): one that waited out its life is no loss only when the same pass said it
 * at least once (`lines`: the clips started, by the name of the line) - the guide's sparkles lead on meanwhile. Said never: a loss.
 */
export const LAPSES_IF_SAID = new Set(['go_next', 'cat_boost']);
/** Whether the word `id`, expired, is no loss: asked again at every frame, or said by the pass at least once (`lines`). */
export const mayLapse = (id, lines = []) => ASKED_AGAIN.has(id) || (LAPSES_IF_SAID.has(id) && lines.some((k) => k.includes(id)));
/** What the queue of the words of events did, as one line of the pass (`later` of window.__game; the measure of its numbers). */
/**
 * Which item each lost word was lost by the end of: `seen` - { expired: [names], crowded: [names] } so far, `later` -
 * the queue's lists now (they only grow: the pass reads them before its reload), `where` - the item just ended.
 */
export function laterBy(seen, later, where) {
  const out = {};
  for (const list of ['expired', 'crowded']) {
    const now = later?.[list] ?? [], was = (seen?.[list] ?? []).slice(0, now.length);
    out[list] = [...was, ...now.slice(was.length).map(() => where)];
  }
  return out;
}
export const laterLine = (later) => (later
  ? `words of events that waited for a quiet moment: ${later.waited.length}${later.waited.length ? ` (${later.waited.join(' ')})` : ''}; said after the wait: ${later.said.length}; waited too long: ${later.expired.join(' ') || 'none'}; crowded out: ${later.crowded.join(' ') || 'none'}; their subject over: ${(later.stale ?? []).join(' ') || 'none'}; left in a world: ${later.cleared.join(' ') || 'none'}`
  : 'words of events: the game shows no queue of them (window.__game.later)');

/**
 * How many times the pass goes to the hub and back once the world is done (5b). The first round builds what is kept
 * for good (the hub's own load, the caches of the shared models); the later ones must leave the world as they found it.
 */
export const TRAVEL_ROUNDS = 4;
/** What the renderer holds after a round (`rows`: [{ geometries, textures }], read in the world played), checked by `travelProblems`. */
export const TRAVEL_KEYS = ['geometries', 'textures'];
/**
 * The rounds hub <-> world (`rows`, the numbers read in the world after each round, the first one first): a number that
 * grows with EVERY round after the first is a thing the world or the hub never frees (S22, 2026-11-26: the pet walking
 * after her, one geometry and one texture more every round). Not "the same every round": the hub loads some things
 * later and lets others go (the feather of the day, the stars), and its numbers swing by a few without a leak.
 * Returns the problems, [] when nothing grows.
 */
export function travelProblems(rows) {
  if (rows.length < 3) return [`${rows.length} round(s) to the hub and back were read, at least 3 are needed`];
  const out = [];
  for (const k of TRAVEL_KEYS) {
    const v = rows.map((r) => r[k]);
    if (!v.every((x) => Number.isFinite(x) && x > 0)) { out.push(`"${k}" was not read after every round: ${v.join(', ')}`); continue; }
    const later = v.slice(1);
    if (later.every((x, i) => i === 0 || x > later[i - 1])) out.push(`"${k}" in the world grew with every round to the hub and back after the first: ${v.join(' -> ')} - something of a world left is not freed`);
  }
  return out;
}

/**
 * The part of a world without the day of its mysterious stars: the pass sets that day by the lever (a day with a green sum, a day with
 * the stars to open) and the game of the next load takes the real one - in a world whose lanes read the stars of the day at
 * the start (the reserve) it is written at once. The day and the word told of it are no progress of the pass; what was solved is kept.
 */
function withoutDay(part) {
  if (!part?.mystery) return part;
  const { day, told, ...rest } = part.mystery;
  return { ...part, mystery: rest };
}

/**
 * The clock of the lanes of stars (src/game/star-lanes.ts) runs with every frame: the game's part and the stored one are
 * read a frame apart and differ by it (184.5504 held, 184.5638 stored: worlds sweet of the published run of 9241342b,
 * 2026-12-16). Within this many seconds it is the same clock; a clock reset or lost is not.
 */
export const LANES_CLOCK_SLACK = 1;
/** `own` with the held clock of the lanes, when its own is within the slack of it. */
function sameClock(own, was) {
  const a = own?.lanes?.clock, b = was?.lanes?.clock;
  if (typeof a !== 'number' || typeof b !== 'number' || Math.abs(a - b) > LANES_CLOCK_SLACK) return own;
  return { ...own, lanes: { ...own.lanes, clock: b } };
}

/**
 * The sapling of «Заповідник» (src/worlds/reserve/sapling.ts) grows by real days at the first load of a later one, so a
 * pass across midnight reads it a stage on. Only that step, as the game takes it: an answered stage `N:ok`, the next one
 * with its question waiting `N+1:ask`, on a later day.
 */
export function saplingGrew(was, now) {
  const a = /^(\d+):ok$/.exec(was?.v ?? ''), b = /^(\d+):ask$/.exec(now?.v ?? '');
  return !!a && !!b && Number(b[1]) === Number(a[1]) + 1 && Number(b[1]) <= SAPLING_STAGES && now.day > was.day;
}
/** STAGES of src/worlds/reserve/sapling.ts (held equal by the test). */
export const SAPLING_STAGES = 3;
/** `own` with the sapling as the game held it, when all that happened to it is a day's growth. */
function sameSapling(own, was) {
  const a = was?.marks?.sapling, b = own?.marks?.sapling;
  return saplingGrew(a, b) ? { ...own, marks: { ...own.marks, sapling: a } } : own;
}

/**
 * The stored save after a reload: the progress of the world played is its own part, exactly as the game held it before
 * the reload (`was`: that part), under worlds.<id> and not on top of the save; the parts of the worlds the save started
 * with (`kept`) are as they were; the stars are the game's (`stars`). Returns the problems, [] when it is right.
 */
export function reloadProblems(stored, worldId, was, kept, stars) {
  const out = [];
  const own = stored.worlds?.[worldId];
  if (!own) out.push(`the stored save has no worlds.${worldId}`);
  else if (JSON.stringify(sameSapling(sameClock(withoutDay(own), was), was)) !== JSON.stringify(withoutDay(was))) out.push(`worlds.${worldId} is ${JSON.stringify(own)} in the stored save, the game held ${JSON.stringify(was)}`);
  for (const [id, part] of Object.entries(kept)) {
    if (JSON.stringify(stored.worlds?.[id]) !== JSON.stringify(part)) out.push(`worlds.${id} changed: ${JSON.stringify(stored.worlds?.[id])}, was ${JSON.stringify(part)}`);
  }
  for (const k of ['quests', 'final', 'starsTaken', 'chestOpen', 'flags', 'pos']) if (k in stored) out.push(`"${k}" is on top of the save, not under worlds.<id>`);
  if (stored.stars !== stars) out.push(`${stored.stars} stars stored, ${stars} in the game`);
  return out;
}

/** The stored save after "start again" (`restart`: is a "start again" button on the start screen, none since 2026-12-20): what is left of the old progress, [] when nothing. */
/**
 * The world's mark that its chains are counted in the steps of item 1 of 2026-12-11 (CHAINS_FLAG of src/game/chains.ts,
 * held equal by its test): set as a world is built, a new save's too - a mark of the save's form, not progress.
 */
export const CHAINS_FLAG = 'chains1';
/** The second mark, the same kind (DROPPED_FLAG of src/game/chains.ts, A3c). */
export const DROPPED_FLAG = 'chains2';

export function restartProblems(stored, restart) {
  const left = [];
  if (stored.stars) left.push(`${stored.stars} stars`);
  if (stored.played) left.push('"played"');
  for (const [id, w = {}] of Object.entries(stored.worlds ?? {})) {
    if (w.final) left.push(`the final (${id})`);
    if (Object.keys(w.quests ?? {}).length) left.push(`quests ${JSON.stringify(w.quests)} (${id})`);
    if (w.starsTaken?.length) left.push(`stars taken ${JSON.stringify(w.starsTaken)} (${id})`);
    if (Object.entries(w.flags ?? {}).some(([k, v]) => v && k !== CHAINS_FLAG && k !== DROPPED_FLAG)) left.push(`flags ${JSON.stringify(w.flags)} (${id})`);
  }
  if (restart) left.push('a "start again" button on the start screen');
  return left;
}

/**
 * The report of a pass (E2E_WORLD_OUT) against what its caller asked for (`want`: { world, size, offline, kinds }): the
 * pass came to its end, in that world and size, with the network as asked, and did an item of every kind of `kinds`.
 * With `want.inWorld` the pass also played a task in the world (`report.worldTasks`). Returns the problems, [] when it is right.
 */
export function reportProblems(report, want) {
  if (!report) return ['it left no report of the pass: it did not come to the end of the description'];
  const out = [];
  if (report.world !== want.world) out.push(`the report is of the world "${report.world}", not "${want.world}"`);
  if (report.size !== want.size) out.push(`the report is of the size "${report.size}", not "${want.size}"`);
  if (report.online !== !want.offline) out.push(`it was played ${report.online ? 'with' : 'without'} the network, the ${want.size} size is played ${want.offline ? 'without' : 'with'} it`);
  const did = (report.items ?? []).filter((i) => (report.order ?? []).includes(i.id));
  for (const k of want.kinds) if (!did.some((i) => i.kind === k)) out.push(`no item of kind "${k}" was done by the pass`);
  if (want.inWorld && !(report.worldTasks ?? []).length) out.push('no task in the world was played by the pass: the world declares one');
  return out;
}

/**
 * The report of a walkthrough of a whole world (tools/sea-pass.mjs, tools/forest-pass.mjs) against its world's own
 * `spec` ({ world, kinds, parts, secrets, skills }): `reportProblems` online in `size`, then the parts of the artifact
 * in the world its description has (at least `parts`), every secret of `secrets` in it and found, every task in the
 * world of `skills` ("<character> <step>" -> the skill) played and written to that skill. [] when it is right.
 */
export function worldPassProblems(report, spec, size = 'mobile') {
  const out = reportProblems(report, { world: spec.world, size, offline: false, kinds: spec.kinds, inWorld: true });
  if (!report) return out;
  const items = report.items ?? [], did = new Set(report.order ?? []);
  const parts = items.filter((i) => i.kind === 'part').length;
  if (parts < spec.parts) out.push(`the description has ${parts} part(s) of the artifact in the world, ${spec.parts} expected`);
  for (const id of spec.secrets) {
    if (!items.some((i) => i.kind === 'secret' && i.id === id)) out.push(`the description has no secret "${id}"`);
    else if (!did.has(id)) out.push(`the secret "${id}" was not found by the pass`);
  }
  for (const [key, skill] of Object.entries(spec.skills)) {
    if (!(report.worldTasks ?? []).includes(key)) { out.push(`the task in the world "${key}" was not played by the pass`); continue; }
    const got = report.worldSkills?.[key];
    if (got !== skill) out.push(`the task in the world "${key}" recorded ${got === undefined ? 'nothing the report shows' : got === null ? 'no skill' : `the skill "${got}"`}, "${skill}" expected`);
  }
  return out;
}

/**
 * The play of a task in the world on a step a chain declares (R97), in order: a) `open` - it is open and waits; b)
 * `wrong` - one wrong move and its course; c) `close` - the close button, nothing recorded, the heroine walks; d)
 * `again` - the action again, the same task anew; e) `solve` - solved through the door, the step recorded.
 */
export const WORLD_TASK_STEPS = ['open', 'wrong', 'half', 'close', 'again', 'solve'];
/** Stars a step of a chain gives (src/game/dialogue.ts): the same with or without mistakes. */
export const STEP_STARS = 3;

/**
 * The step of the chain `item` a task in the world has opened at (`part`: the world's part of the save as the game holds
 * it - the step done so far is the one playing): { step, error }. `error`: the description does not declare that step
 * as played in the world (`inWorld`), or the item is no chain - null when it does.
 */
export function worldStepOf(item, part, kind) {
  const step = Number(part?.quests?.[item?.id] ?? 0);
  if (!item || item.kind !== 'chain') return { step, error: `a task in the world ("${kind}") is open ${item ? `in the item "${item.id}" (${item.kind})` : 'between the items'}, and only a step of a chain plays one` };
  const declared = item.inWorld ?? [];
  if (!declared.includes(step)) {
    return { step, error: `a task in the world ("${kind}") opened at step ${step + 1} of the chain "${item.id}", which its description does not declare (inWorld: ${JSON.stringify(declared)}) - world.worldTasks does not name it` };
  }
  return { step, error: null };
}

/**
 * a) and d): the task just opened (`state`: __game.worldTask.state) waits for input, with no mistake and no hint, and
 * nothing kept - or, opened anew after it was left in its middle, exactly that middle (`middle`).
 */
export function openProblems(state, kind, middle = []) {
  if (!state) return ['no task in the world is open'];
  const out = [];
  if (kind && state.kind !== kind) out.push(`the task is "${state.kind}", not the "${kind}" opened before`);
  if (state.phase !== 'input') out.push(`its phase is "${state.phase}", not "input"`);
  if (state.wrongs !== 0) out.push(`${state.wrongs} wrong move(s) at its start`);
  if (state.rung !== 0) out.push(`the rung ${state.rung} of the hint at its start`);
  if (!Array.isArray(state.progress)) out.push(`its middle is ${JSON.stringify(state.progress)}, not a list`);
  else if (JSON.stringify(state.progress) !== JSON.stringify(middle)) {
    out.push(middle.length ? `it opens anew in the middle ${JSON.stringify(state.progress)}, not in the one it was left in ${JSON.stringify(middle)}` : `it starts in a middle: ${JSON.stringify(state.progress)}`);
  }
  if (Array.isArray(state.progress) && middle.length && state.moves !== middle.length) out.push(`${state.moves} right move(s) at its start in a middle of ${middle.length}`);
  return out;
}

/**
 * The middle (after `half` of the door made `made` right moves; `state` - where the task stands, `rec` - RECORD): still
 * open and waiting, the mistakes of b) (`mistakes`, one unless the kind asks for more) still counted, the moves made and
 * kept as its middle, and that middle in the stored save as in the game's (a child may leave at any moment: what is
 * done is stored at once).
 */
export function halfProblems(state, made, rec, mistakes = 1) {
  if (!state) return ['the task in the world is not open in its middle'];
  const out = [];
  if (state.phase !== 'input') out.push(`its phase is "${state.phase}", not "input"`);
  if (state.wrongs !== mistakes) out.push(`${state.wrongs} wrong moves counted, the ${mistakes === 1 ? 'one' : mistakes} of b) expected`);
  if (state.moves !== made) out.push(`${state.moves} right move(s) counted for the ${made} made`);
  if (!Array.isArray(state.progress) || !state.progress.length) out.push(`its middle is ${JSON.stringify(state.progress)}: a kind that keeps one keeps nothing`);
  if (rec.held !== rec.stored) out.push(`the stored save holds ${rec.stored}, the game ${rec.held}: the middle is not stored at once`);
  return out;
}

/**
 * b): after wrong move `n` (1 for the first) and its course (`state`), the lines said since it (`voice`: { started - the
 * lines whose clips were started, synth - the lines left to the synthesizer, line - the line the bubble holds, muted }):
 * `n` mistakes, waiting again, rung `n` of the hint (the third for every later one, LEARN-10); "try again" and the hint
 * by their clips.
 */
/** The line a started clip says: its id without the folder of a next world (`sea/`) and the voice of a character (`@Leda`). */
const clipLine = (clip) => clip.replace(/^[^/]+\//, '').replace(/@[^@/]*$/, '');

export function wrongProblems(state, voice, n = 1) {
  if (!state) return ['the task in the world is not open after a wrong move'];
  const out = [], rung = Math.min(n, 3);
  if (state.wrongs !== n) out.push(`${state.wrongs} wrong moves counted for ${n === 1 ? 'one' : n}`);
  if (state.phase !== 'input') out.push(`its phase is "${state.phase}", not "input" again`);
  if (state.rung !== rung) out.push(`the rung of the hint is ${state.rung}, not ${rung}`);
  const started = [...new Set(voice.started)];
  if (voice.synth.length) out.push(`lines left to the synthesizer: ${voice.synth.join(' ')}`);
  if (started.length < 2) out.push(`the clips of "try again" and of the hint were not both started (started: ${started.join(' ') || 'none'})`);
  else if (!voice.muted && !started.some((k) => clipLine(k) === voice.line)) out.push(`the bubble holds "${voice.line}", whose clip was not started (started: ${started.join(' ')})`);
  return out;
}

/** What a step of a task records, in memory and in the stored save: the world's part (but where she stands), the stars, the skills. */
export const RECORD = (id) => {
  // the clock of the yellow lanes (src/game/star-lanes.ts) runs with the game's time: it is not a step
  const part = (w) => { const { pos, lanes, ...rest } = w ?? {}; return lanes ? { ...rest, lanes: { ...lanes, clock: 0 } } : rest; };
  const st = JSON.parse(localStorage.getItem('amw-save') || '{}'), s = window.__game.save;
  return {
    state: window.__game.worldTask.state,
    held: JSON.stringify({ part: part(s.worlds[id]), stars: s.stars, skills: s.skills }),
    stored: JSON.stringify({ part: part(st.worlds?.[id]), stars: st.stars, skills: st.skills }),
    // what the story that left a chain still pays through its first deed (src/game/own-tale.ts stepPays): id -> { deed, stars }
    tale: Object.fromEntries((window.__game.npcs ?? []).filter((n) => n.def?.taleStars).map((n) => [n.def.id, {
      deed: n.def.steps.findIndex((x) => x !== 'tale' && x !== 'part'), stars: n.def.taleStars, paid: s.worlds[id]?.flags?.[`tale_paid_${n.def.id}`] === true,
    }])),
  };
};

/** c): closed (`after`) - no task open, and in memory and in the stored save exactly what was there when it opened (`before`). */
export function closeProblems(before, after) {
  const out = [];
  if (after.state) out.push(`the task is still open after its close button: ${JSON.stringify(after.state)}`);
  if (after.held !== before.held) out.push(`the game holds ${after.held}, at its opening ${before.held}`);
  if (after.stored !== before.stored) out.push(`the stored save holds ${after.stored}, at its opening ${before.stored}`);
  return out;
}

/**
 * e): solved (`after`) - no task open; in memory and in the stored save the chain `id` is at step `step` + 1, STEP_STARS
 * more stars, one task more in exactly one skill - or, for a task written to no skill (`skilled` false, the chain's
 * `noSkill`), every skill exactly as at the opening (`before`).
 */
export function solveProblems(before, after, id, step, skilled = true) {
  if (after.state) return [`the task is still open after solve(): ${JSON.stringify(after.state)}`];
  const out = [];
  for (const where of ['held', 'stored']) {
    const was = JSON.parse(before[where]), now = JSON.parse(after[where]), name = where === 'held' ? 'the game' : 'the stored save';
    if (now.part?.quests?.[id] !== step + 1) out.push(`${name} holds the chain "${id}" at ${JSON.stringify(now.part?.quests?.[id])}, not ${step + 1}`);
    // the first deed of a chain whose story left pays the story's stars too, unless the save had paid them (stepPays)
    const owed = before.tale?.[id], more = owed && owed.deed === step && !owed.paid ? owed.stars : 0;
    if (now.stars !== was.stars + STEP_STARS + more) out.push(`${name} holds ${now.stars} stars, ${was.stars} + ${STEP_STARS + more} expected`);
    if (!skilled) {
      // a task written to no skill: not one number of any skill moves (its level is only read)
      const moved = [...new Set([...Object.keys(now.skills ?? {}), ...Object.keys(was.skills ?? {})])].filter((k) => JSON.stringify(now.skills?.[k]) !== JSON.stringify(was.skills?.[k]));
      if (moved.length) out.push(`${name}: the skills changed in ${moved.map((k) => `${k} ${JSON.stringify(was.skills?.[k])} -> ${JSON.stringify(now.skills?.[k])}`).join(', ')}, the step is written to no skill`);
      continue;
    }
    const grew = Object.keys(now.skills ?? {}).filter((k) => now.skills[k].tasks !== was.skills?.[k]?.tasks);
    // a skill the save had no task of before (the reserve's scales give «Міри» its first) counts from none
    const one = grew.length === 1 && now.skills[grew[0]].tasks === (was.skills?.[grew[0]]?.tasks ?? 0) + 1;
    if (!one) out.push(`${name}: the tasks of the skills changed in ${grew.map((k) => `${k} ${was.skills?.[k]?.tasks} -> ${now.skills[k].tasks}`).join(', ') || 'none'}, one task more in one skill expected`);
  }
  return out;
}

/**
 * e) solved, a task of a puzzle of several in one step (WorldTaskState.stage, not its last): no task open, the chain
 * still at its step, its task recorded in exactly one skill - in memory and in the stored save. The step ends with the
 * puzzle's last task (`solveProblems`).
 */
export function stageProblems(before, after, id, step) {
  if (after.state) return [`the task is still open after solve(): ${JSON.stringify(after.state)}`];
  const out = [];
  for (const where of ['held', 'stored']) {
    const was = JSON.parse(before[where]), now = JSON.parse(after[where]), name = where === 'held' ? 'the game' : 'the stored save';
    if ((now.part?.quests?.[id] ?? 0) !== step) out.push(`${name} holds the chain "${id}" at ${JSON.stringify(now.part?.quests?.[id])}, not ${step}: a task of the puzzle before its last ended the step`);
    const grew = Object.keys(now.skills ?? {}).filter((k) => now.skills[k].tasks !== was.skills?.[k]?.tasks);
    const one = grew.length === 1 && now.skills[grew[0]].tasks === (was.skills?.[grew[0]]?.tasks ?? 0) + 1;
    if (!one) out.push(`${name}: the tasks of the skills changed in ${grew.map((k) => `${k} ${was.skills?.[k]?.tasks} -> ${now.skills[k].tasks}`).join(', ') || 'none'}, one task more in one skill expected`);
  }
  return out;
}

/**
 * The skill a solved step recorded (`before`, `after`: RECORD, in the stored save): the one whose tasks grew, null for
 * none - or for more than one, which `solveProblems` reports.
 */
export function recordedSkill(before, after) {
  const was = JSON.parse(before.stored).skills ?? {}, now = JSON.parse(after.stored).skills ?? {};
  const grew = Object.keys(now).filter((k) => now[k]?.tasks !== was[k]?.tasks);
  return grew.length === 1 ? grew[0] : null;
}

/** The steps the chains of `items` declare as played in the world that the pass did not meet (`met`: "<id> <step>"), as "<id> <step>". */
export function unmetWorldSteps(items, met) {
  return items.filter((i) => i.kind === 'chain').flatMap((i) => (i.inWorld ?? []).map((k) => `${i.id} ${k}`)).filter((k) => !met.includes(k));
}

// ---- in the page: each function is sent as it is, so it reads nothing but the page ----
/** The description as the game shows it now. */
const LOOK = (need) => ({
  items: window.__game.items,
  missing: typeof window.__game.missing === 'function' ? window.__game.missing(need ?? undefined) : undefined,
  problems: window.__game.itemProblems,
});
/**
 * What is on the screen for the item `id` (null: for none of them), in one word: 'card' - a card of the fanfare; 'task' -
 * a panel task that waits for its answer; 'won' - one that is solved and on its way out; 'on' - the item is on (for
 * null: any item); 'busy' - the game holds the controls; 'over' - the item is done and nothing is going on, or what
 * goes on is another item that has come on (for null: nothing is going on); 'idle' - nothing is going on and the item
 * is not done; 'world' - a task played in the world is open (src/game/worldtasks/core.ts); 'dare' - the card «А складніше
 * зможеш?» after a step solved cleanly (LEARN-28, src/game/dare.ts).
 */
const STATE = (id) => {
  const shown = (e) => !document.getElementById(e).classList.contains('hidden');
  const items = window.__game.items ?? [], it = items.find((x) => x.id === id);
  if (shown('fanfare')) return 'card';
  if (document.querySelector('#trade:not(.hidden) .dare-card')) return 'dare';
  if (shown('task')) return document.getElementById('task').classList.contains('won') ? 'won' : 'task';
  if (window.__game.worldTask?.state) return 'world';
  if (it ? it.active : items.some((x) => x.active)) return 'on';
  if (it && it.done && items.some((x) => x.active)) return 'over';
  if (window.__game.busy) return 'busy';
  return !it || it.done ? 'over' : 'idle';
};
/** A predicate for `gameUntil`: the state of the item a[0] is no longer a[1]. */
const LEFT = `(a) => (${STATE})(a[0]) !== a[1]`;
/** The same as an expression for `page.waitForFunction` (a string is evaluated there as it is, never called). */
const left = (id, was) => `(${LEFT})(${JSON.stringify([id, was])})`;
/** The stored save. */
const STORED = () => JSON.parse(localStorage.getItem('amw-save') || '{}');
/**
 * The watch of the stars: from now on every frame compares the stars of the game with the frame before - they never go
 * down, and a star won is in the stored save in the same frame (window.__stars: { last, drops, unsaved, frames }).
 */
const WATCH_STARS = () => {
  const w = window.__stars = { last: window.__game.save.stars, drops: [], unsaved: [], frames: 0 };
  const look = () => {
    const n = window.__game.save.stars;
    if (n < w.last) w.drops.push(`${w.last} -> ${n}`);
    if (n > w.last) { const st = JSON.parse(localStorage.getItem('amw-save') || '{}'); if (st.stars !== n) w.unsaved.push(`${w.last} -> ${n}, stored ${st.stars}`); }
    w.last = n; w.frames++; requestAnimationFrame(look);
  };
  look();
};

/**
 * Plays the world `h.worldId` by its description. `h` is what tools/shot.mjs hands in: the page and its helpers (`g` -
 * evaluate in the page, `T` - a limit of the clock under E2E_SLOW, `shot` - a picture with the layout check, `tapOn`,
 * `act` - the action button, `why`, `visible`, `gameUntil` - a wait in game time, `fanfareUp` - is the block's own card
 * up (an achievement's scene is closed on the way), `closeBook`, `checkLinks`, `checkQuestion`,
 * `checkVoice`), the list of `errors`, `QUESTIONS` by task type, the size `mode` and whether it is a `touch` one, the
 * fixed `level`, `stuckMs`, and the save the page started from: `kept` - { id of a world: its part }, which must stay
 * as it is, and `stars`. `o`: { need, out } - E2E_WORLD_NEED and E2E_WORLD_OUT, read from the environment by default.
 * Returns what `checkVoice` found at the end. A failure that ends the pass is thrown.
 */
/** What holds the screen (in the page): for the line of an episode that did not come. */
const SCREEN_NOW = () => ({ fanfare: !document.querySelector('#fanfare')?.classList.contains('hidden'), trade: !!document.querySelector('#trade:not(.hidden) *'),
  act: !document.querySelector('#btnAct')?.classList.contains('hidden'), busy: window.__game.busy, speaking: window.__game.speaking, line: window.__game.line,
  paused: window.__game.paused, hero: [window.__game.hero.root.position.x, window.__game.hero.root.position.z].map((v) => Math.round(v * 10) / 10) });

/** The voice of the page as the checks every world shares read it (in the page): the clips, the synthesizer, the planner, the words of events. */
const VOICE_NOW = () => ({ clips: window.__game.voice.clips, synth: [...new Set(window.__game.voice.synth)], trouble: (window.__game.voice.trouble ?? []).map((t) => `${t.clip} ${t.why} -> ${t.then}`), dropped: [...window.__game.dropped], lines: Object.keys(window.__starts ?? {}),
  later: window.__game.later ? Object.fromEntries(Object.entries(window.__game.later).map(([k, v]) => [k, [...v]])) : null });

/** The hours the step of the time of day shows (src/game/daytime.ts): the morning, the evening and the cosy night, each with its picture and the phase it is whole in. */
export const HOURS_SHOWN = [[7, 'morning', 'dawn'], [19, 'evening', 'dusk'], [22, 'night', 'night']];
/** Draw calls an hour may add over noon in the same place (things moving into the frame); the hour itself adds none. */
export const HOUR_CALLS_SLACK = 3;
/**
 * The step of the time of day at the end of a world's pass (the lead's word of 2026-12-08): where she stands, noon, then
 * each of HOURS_SHOWN - the hour shown (`__game.daytime.state`), a picture with the measure of the layout (`daytime-<name>`)
 * and its draw calls no more than noon's (and HOUR_CALLS_SLACK) - then noon again. No reload: the hour is a lever.
 * `h` - { g, shot, gameSeconds }; returns the problems (empty: none) and the line to print.
 */
export async function hoursOfDay(h, where) {
  const { g, shot, gameSeconds } = h, problems = [];
  const look = async () => { await gameSeconds(1.5); return g(() => ({ calls: window.__game.renderer.info.render.calls, st: window.__game.daytime?.state ?? null })); };
  const noon = await look();
  if (!noon.st) return { problems: [`${where}: no __game.daytime with ?debug`], line: '' };
  if (noon.st.hour !== 12 || noon.st.dusk !== 0 || noon.st.dawn !== 0) problems.push(`${where}: under ?debug it is not noon: ${JSON.stringify(noon.st)}`);
  const seen = [`noon ${noon.calls} calls`];
  try {
    for (const [hour, name, phase] of HOURS_SHOWN) {
      await g((x) => window.__game.daytime.set(x), hour);
      const r = await look();
      if (r.st.hour !== hour || r.st[phase] !== 1) problems.push(`${where}: ${hour}:00 shows ${JSON.stringify(r.st)}`);
      if (r.calls > noon.calls + HOUR_CALLS_SLACK) problems.push(`${where}: ${hour}:00 draws ${r.calls} calls, noon ${noon.calls}: the hour adds draws`);
      await shot(`daytime-${name}`);
      seen.push(`${hour}:00 ${r.calls}`);
    }
  } finally {
    await g(() => window.__game.daytime.set(null)).catch(() => {});
  }
  return { problems, line: `time of day in ${where}: ${seen.join(', ')}; pictures daytime-${HOURS_SHOWN.map(([, n]) => n).join(', daytime-')}; noon again` };
}

export async function playWorld(h, o = {}) {
  const { page, g: gOf, T, shot: shotOf, tapOn, act, why, visible: visibleOf, gameUntil, fanfareUp: fanfareUpOf, closeBook, checkLinks, checkQuestion, checkVoice,
    errors, QUESTIONS, mode, touch, level, stuckMs, worldId, kept, stars: starsGiven } = h;
  const fail = (what) => { throw new Error(`world "${worldId}": ${what}`); };
  // every call into the page, and every picture, with a limit of the clock: one that does not come back fails with what
  // was asked, the page and the machine, instead of holding the walkthrough to the limit of its part
  const limited = (p, what) => answers(p, T, () => `world "${worldId}": the page did not answer ${what} in ${PAGE_CALL_MS / 1000} s of the clock (page closed: ${page.isClosed()}; ${machineNow()})`);
  const g = (fn, ...a) => limited(gOf(fn, ...a), `a call (${String(fn).replace(/\s+/g, ' ').slice(0, 90)})`);
  const shot = (n) => limited(shotOf(n), `the picture "${n}"`);
  const visible = (sel) => limited(visibleOf(sel), `whether ${sel} is shown`);
  const fanfareUp = (...a) => limited(fanfareUpOf(...a), 'whether a card of the fanfare is up');
  const asked = readNeed(o.need ?? process.env.E2E_WORLD_NEED ?? '');
  if (asked.error) fail(asked.error);
  const out = o.out ?? process.env.E2E_WORLD_OUT ?? '';
  /** E2E_WORLD_ONLY=episodes (the part "episodes" of tools/worlds.mjs): the world starts done, only its episodes are played. */
  const episodesOnly = (o.only ?? process.env.E2E_WORLD_ONLY ?? '') === 'episodes';
  /**
   * E2E_WORLD_ONLY=late (the part "sky-late" of tools/worlds.mjs, 2026-12-12: the part "sky" came to 74 % of its limit):
   * the world starts done, only the steps after its items are played - LATE_STEPS, what each needs is in the save done.
   * E2E_WORLD_SKIP=late: the pass of the whole world leaves those steps to that part. Neither: every step, as before.
   */
  const late = (o.only ?? process.env.E2E_WORLD_ONLY ?? '') === 'late';
  const skipLate = (o.skip ?? process.env.E2E_WORLD_SKIP ?? '') === 'late';
  if (late && skipLate) fail('E2E_WORLD_ONLY=late and E2E_WORLD_SKIP=late: the pass would play nothing');
  /** E2E_WORLD_ONLY=seasons (the parts "forest-seasons", "sea-seasons", "sweet-seasons"): the world starts done, only its seasons are played (step 5c). */
  const seasonsOnly = (o.only ?? process.env.E2E_WORLD_ONLY ?? '') === 'seasons';
  /** E2E_WORLD_SEASONS=apart: the seasons of this world have a part of their own, a whole walkthrough leaves step 5c to it. */
  const seasonsApart = process.env.E2E_WORLD_SEASONS === 'apart';
  const fromDone = episodesOnly || late || seasonsOnly;
  /** The steps of LATE_STEPS this pass played (the report's `late`): the parts read them. */
  const lateRan = [];
  const started = Date.now(); /* clock: log-time */
  const seen = () => g(LOOK, asked.need);
  const itemsNow = () => g(() => window.__game.items);
  // which item each word of an event was lost by the end of (VOICE-17, `laterBy`): read after every item
  let lostBy = { expired: [], crowded: [] };
  const laterNote = async (where) => {
    lostBy = laterBy(lostBy, await g(() => (window.__game?.later ? { expired: [...window.__game.later.expired], crowded: [...window.__game.later.crowded] } : null)), where);
  };
  const stored = () => g(STORED);
  /** The world's part of the save as the game holds it now (null before the world is entered). */
  const partNow = () => g((id) => window.__game.save.worlds[id] ?? null, worldId);
  /** The game shows itself and its frames run: the screen of a page just loaded is ready for a picture. */
  const shows = (what) => page.waitForFunction(() => !!window.__game?.save && window.__game.time > 0, null, { timeout: T(30000) }) /* clock: page-load */
    .catch(() => fail(`${what}: no window.__game with running frames - the game does not show itself with ?debug`));
  const stateOf = (id) => g(STATE, id);
  /** s of the game's own clock (`__game.time`, ?debug): what an item does goes on in it. */
  const gameNow = () => g(() => window.__game.time);
  /** The state of the item `id` is no longer `was`: true - it changed, false - `seconds` of game time passed first. */
  const leaves = (id, was, seconds) => gameUntil(LEFT, [id, was], seconds);
  const gameSeconds = (s) => gameUntil('() => false', null, s);
  // look? - { x, z }: she and the camera turned to look at that point (a picture of a thing), else as they were
  const stand = async (at) => {
    await g(([x, z, b]) => {
      const G = window.__game; G.teleport(x, z);
      if (b) { const yaw = Math.atan2(-(b.x - x), -(b.z - z)); G.cam.yaw = yaw; G.hero.heading = yaw + Math.PI; }
    }, [at.x, at.z, at.look ?? null]);
    await gameSeconds(SETTLES);
  };
  const button = () => gameUntil(() => !document.getElementById('btnAct').classList.contains('hidden'), null, REACTS);
  const tapScreen = () => { const v = page.viewportSize(); return touch ? page.touchscreen.tap(v.width / 2, v.height / 2) : page.mouse.click(v.width / 2, v.height / 2); };
  // The heroine walks: "forward" is held until she has moved half a step in 3 s of game time (as in tools/shot.mjs).
  const walks = async () => {
    const from = await g(() => [window.__game.hero.root.position.x, window.__game.hero.root.position.z]);
    await page.keyboard.down('KeyW');
    try {
      return await gameUntil(([x, z]) => Math.hypot(window.__game.hero.root.position.x - x, window.__game.hero.root.position.z - z) > 0.5, from, 3);
    } finally { await page.keyboard.up('KeyW'); }
  };

  /** The card of the fanfare that is up: an achievement's scene is closed by `fanfareUp`, the block's own is pictured and closed here. */
  const closeCard = async (where, picture) => {
    if (!(await fanfareUp(where))) return;
    await picture();
    const title = await g(() => document.querySelector('#fanfareTitle').textContent);
    await tapOn('#fanfareOk').catch((e) => fail(`${where}: the button of its card cannot be pressed: ${why(e)}`));
    // the card is gone, or the next one has taken its place
    await page.waitForFunction((t) => document.querySelector('#fanfare').classList.contains('hidden') || document.querySelector('#fanfareTitle').textContent !== t
      || document.querySelector('#fanfare').classList.contains('ach'), title, { timeout: T(15000) }).catch(() => {}); /* clock: input-event */
  };
  const epState = (i) => g((i) => window.__game.episodes[i].state(), i);
  /**
   * Waits up to `seconds` of game time for `test(arg)`, closing as a child does each card of an achievement that comes
   * meanwhile: on a slow runner the achievements of "play" come some seconds after it, and a card up holds the screen
   * that an episode waits to be calm (the red gate of 2026-12-03, 84f44a74).
   */
  const comesClosingCards = async (test, arg, seconds, where) => {
    for (let t = 0; t < seconds; t += 0.5) {
      if (await visible('#fanfare')) await closeCard(where, async () => {});
      if (await g(test, arg)) return true;
      await gameSeconds(0.5);
    }
    return g(test, arg);
  };
  /**
   * Step 4e, the world's episodes (PLAY-46 and on, src/game/marks.ts): what she changes in the world and it keeps. Played
   * by the part "episodes" of tools/worlds.mjs only (E2E_WORLD_ONLY=episodes), from the save of the world done: the
   * walkthrough of a whole world plays its chains, the episodes come after them in a part of their own (the lead,
   * 2026-12-03: the Sweet Land with its sign came to its limit). Returns the episodes as the world declares them.
   */
  /**
   * An episode "dance" (step 4e, Zheleyka's dance of PLAY-53): at `meet`, the camera turned to `look`, real taps on its
   * tiles in `order`; the bear walking after her hops onto each as it is tapped, then the whole dance once more by itself;
   * the mark `value` is kept.
   */
  const playDance = async (ep, where) => {
    await stand(ep.meet);
    await g(([f, a]) => { window.__game.cam.yaw = Math.atan2(-(a.x - f.x), -(a.z - f.z)); }, [ep.meet, ep.look]);
    await gameSeconds(2);
    const onScreen = () => g((i) => {
      const V = window.__game.THREE.Vector3, cam = window.__game.camera, right = new V(1, 0, 0).applyQuaternion(cam.quaternion);
      const px = (p) => { const s = p.clone().project(cam); return new V((s.x * 0.5 + 0.5) * innerWidth, (-s.y * 0.5 + 0.5) * innerHeight, s.z); };
      return window.__game.episodes[i].tiles().map((q) => {
        const p = new V(q.x, q.y, q.z), c = px(p), under = c.z < 1 ? document.elementFromPoint(c.x, c.y) : null;
        return { x: c.x, y: c.y, px: 2 * Math.hypot(...px(p.clone().addScaledVector(right, q.r)).toArray().slice(0, 2).map((v, j) => v - [c.x, c.y][j])), under: under ? under.id || under.localName : 'nothing' };
      });
    }, ep.i);
    const sizes = await onScreen();
    if (sizes.some((q) => q.px < MIN_TAP_PX)) errors.push(`episodes: ${mode} ${worldId}: ${where}: tiles ${sizes.map((q) => Math.round(q.px)).join(', ')} px across, at least ${MIN_TAP_PX}`);
    await shot(`episode-${ep.id}-tiles`);
    for (const [n, k] of ep.order.entries()) {
      const q = (await onScreen())[k];
      if (q.under !== 'c') fail(`${where}: tile ${k} cannot be tapped at ${Math.round(q.x)},${Math.round(q.y)}: there is "${q.under}"`);
      if (touch) await page.touchscreen.tap(q.x, q.y); else await page.mouse.click(q.x, q.y);
      // the bear on that tile
      if (!(await gameUntil(([i, n]) => window.__game.episodes[i].state().hops.length > n, [ep.i, n], 10))) fail(`${where}: the bear did not hop onto tile ${k}: ${JSON.stringify(await epState(ep.i))}`);
    }
    if (!(await gameUntil(([i, n]) => window.__game.episodes[i].state().hops.length >= n && window.__game.episodes[i].state().queue.length === 0, [ep.i, ep.order.length * 2], 20))) {
      fail(`${where}: the bear did not hop the dance once more: ${JSON.stringify(await epState(ep.i))}`);
    }
    const st = await epState(ep.i), want = [...ep.order, ...ep.order];
    if (JSON.stringify(st.hops.slice(0, want.length)) !== JSON.stringify(want)) fail(`${where}: the bear hopped ${JSON.stringify(st.hops)}, ${JSON.stringify(want)} expected`);
    const marked = await g(([w, id]) => window.__game.save.worlds[w]?.marks?.[id] ?? null, [worldId, ep.id]);
    if (marked?.v !== ep.value) errors.push(`episodes: ${mode} ${worldId}: ${where}: the save's mark is ${JSON.stringify(marked)}, "${ep.value}" expected`);
    await shot(`episode-${ep.id}-danced`);
    console.log(`episode ${ep.id}: tiles ${JSON.stringify(ep.order)} tapped (${sizes.map((q) => Math.round(q.px)).join(', ')} px), the bear hopped ${JSON.stringify(st.hops)}; the mark "${marked?.v}"`);
  };
  /**
   * After the reload (step 6b): the dance kept, and at the Great Tree the bear hops it round the ring of mushrooms while
   * she stands by the stump, the cat saying once that it remembers it; then back to the world.
   */
  /**
   * The change of world to `w`, waited for in game time: the promise of __game.travel is not awaited in the page (a
   * page.evaluate has no limit of its own - a change that never ends hung the part "episodes" to its 600 s twice,
   * 2026-12-04, with nothing said). Fails with what it waited for and what there is.
   */
  const travelTo = async (w, where) => {
    await g((w) => { window.__travelTo = 'going'; window.__game.travel(w).then((r) => { window.__travelTo = r; }, (e) => { window.__travelTo = `error: ${e?.message ?? e}`; }); }, w);
    const now = () => g(() => ({ travel: window.__travelTo, world: window.__game.world, transitioning: window.__game.transitioning }));
    if (!(await comesClosingCards(() => window.__travelTo !== 'going', null, 90, where))) fail(`${where}: the change of world to "${w}" did not end in 90 s of game time: ${JSON.stringify(await now())}, ${JSON.stringify(await g(SCREEN_NOW))}`);
    const r = await g(() => window.__travelTo);
    if (r !== true) fail(`${where}: the change of world to "${w}" was refused (${JSON.stringify(r)}): ${JSON.stringify(await now())}, ${JSON.stringify(await g(SCREEN_NOW))}`);
  };
  const danceAtTheTree = async (ep, where) => {
    const st = await epState(ep.i);
    if (st.mark !== ep.value) { errors.push(`episodes: ${mode} ${worldId}: ${where} after the reload: ${JSON.stringify(st)}, "${ep.value}" expected`); return; }
    console.log(`${where} after the reload: to the hub (${machineNow()})`);
    await travelTo('hub', where);
    // the hub settled, not a frame between the scenes of its entry (`hubSettled`): the tour, the arches, Pip's meeting
    if (!(await comesClosingCards(hubSettled, null, 120, where))) fail(`${where}: the hub did not settle in 120 s of game time: ${JSON.stringify(await g(hubNow))}, ${JSON.stringify(await g(SCREEN_NOW))}`);
    if (!(await g(() => !!window.__game.hub?.dance))) fail(`${where}: the hub has no dance of the bear: ${JSON.stringify(await g(hubNow))}`);
    console.log(`${where} after the reload: in the hub`);
    const d0 = await g(() => window.__game.hub.dance());
    if (!d0.on) fail(`${where}: at the Great Tree the bear does not dance: ${JSON.stringify(d0)}`);
    // by the stump, still: the bear dances the dance there, the cat's word once
    await stand({ x: d0.stump.x + 2.5, z: d0.stump.z });
    if (!(await comesClosingCards(([n]) => window.__game.hub.dance().danced.length >= n, [ep.order.length * 2], 30, where))) fail(`${where}: at the stump the bear did not hop the dance: ${JSON.stringify(await g(() => window.__game.hub.dance()))}`);
    const d1 = await g(() => window.__game.hub.dance()), want = [...ep.order, ...ep.order];
    if (JSON.stringify(d1.danced.slice(0, want.length)) !== JSON.stringify(want)) fail(`${where}: at the Great Tree the bear hopped ${JSON.stringify(d1.danced)}, ${JSON.stringify(want)} expected`);
    if (!d1.said) fail(`${where}: the cat did not say that the bear remembers the dance`);
    await shot(`episode-${ep.id}-tree`);
    console.log(`${where} after the reload: danced at the stump, back to the world`);
    await gameUntil(() => !window.__game.speaking, null, 15);
    await travelTo(worldId, `${where}, the way back`);
    if (!(await comesClosingCards((w) => window.__game.world === w && !window.__game.busy, worldId, 60, where))) fail(`${where}: the world did not come back`);
    console.log(`episode ${ep.id} after the reload: "${st.mark}" kept; at the Great Tree the bear hopped ${JSON.stringify(d1.danced.slice(0, want.length))} round the ring, "hub_pet_dance" said`);
  };
  /** How many times a clip of the line `k` has started on this page. */
  const startsOf = (k) => g((k) => Object.entries(window.__starts ?? {}).filter(([c]) => c.includes(k)).reduce((a, [, n]) => a + n, 0), k);
  /** A point `r` m from `at` where she may stand (clear of the world's obstacles), the first of eight ways round it; null - none. */
  const clearBy = (at, r) => g(([at, r]) => {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4, x = at.x + Math.sin(a) * r, z = at.z + Math.cos(a) * r;
      if (window.__game.free(x, z, 0.4)) return { x, z };
    }
    return null;
  }, [at, r]);
  /**
   * An episode "seek" (step 4e, hide-and-seek with Imbir of PLAY-52): at `meet` his card comes; «Грати» - the screen dims,
   * he is gone from home to a place to hide; the action button gives a sign anywhere in the town, his talk off; near him
   * he is found - his lines, the mark - and home again. A second game ends as she walks out of the town; ✕ puts the
   * card off for the visit. A pet that hides (`home: null`, the owlet of the forest, PLAY-60): its home is by her side -
   * the sign is asked where the game began (`meet`), and «home again» is the pet back within BY_HER m of her.
   */
  /**
   * m: a pet by her side again - its place behind her, 1.14 m off (src/game/pets.ts SIDE 0.9, BACK 0.7), where it stands
   * once within NEAR 0.45 of it, pushed out of the cat's way (PET_GAP) - and a margin; m: how far from its place to hide
   * a pet stands, pushed out of what hides it (the trunk's collider, the root's mound: src/worlds/forest/owlet-play.ts).
   */
  const BY_HER = 2.2, PET_AT = 0.9;
  /** The one who hid is home again within `s` s of game time: at `home`, or (a pet, `home: null`) by her side. */
  const homeAgain = (ep, s) => gameUntil(([i, h, r]) => {
    const st = window.__game.episodes[i].state(), w = st.who ?? st.imbir, p = window.__game.hero.root.position;
    if (st.phase !== 'home' || !w) return false;
    return h ? Math.hypot(w.x - h.x, w.z - h.z) < 0.05 : Math.hypot(w.x - p.x, w.z - p.z) < r;
  }, [ep.i, ep.home, BY_HER], s);
  const seekEpisode = async (ep, where) => {
    const st = () => epState(ep.i);
    const pet = ep.home === null, who = (s) => s.who ?? s.imbir;
    const cardComes = async (what) => {
      await stand(ep.meet);
      if (!(await comesClosingCards((i) => window.__game.episodes[i].state().open, ep.i, 15, where))) {
        fail(`${where}: ${what}: its card did not come at ${JSON.stringify(ep.meet)}: ${JSON.stringify(await st())}; the screen: ${JSON.stringify(await g(SCREEN_NOW))}`);
      }
    };
    const plays = async (what) => {
      await tapOn(ep.choices[0]).catch((e) => fail(`${where}: ${what}: its choice cannot be pressed: ${why(e)}`));
      if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'hidden', ep.i, REACTS))) fail(`${where}: ${what}: he did not go to hide: ${JSON.stringify(await st())}`);
      return (await st()).at;
    };
    const near = (a, b, r) => Math.hypot(a.x - b.x, a.z - b.z) <= r;
    // ---- the first game: asked, the dim, hidden, a sign, found ----
    await cardComes('the first game');
    if (!(await st()).asked || (await startsOf(ep.lines.ask)) < 1) errors.push(`episodes: ${mode} ${worldId}: ${where}: the card came without "${ep.lines.ask}"`);
    await gameUntil(() => !window.__game.speaking, null, 15);
    await shot(`episode-${ep.id}-card`);
    const go0 = await startsOf(ep.lines.go);
    await g((i) => window.__game.episodes[i].holdBlink(true), ep.i);
    const at = await plays('the first game');
    if (!(await gameUntil((i) => window.__game.episodes[i].state().blink, ep.i, REACTS))) errors.push(`episodes: ${mode} ${worldId}: ${where}: the screen did not dim as he went`);
    const hid = await st();
    // a pet stands at its place as the world's obstacles let it (the heap's, the root's, the trunk's), its figure hidden
    if (pet ? !near(who(hid), at, PET_AT) || hid.shown : !near(who(hid), at, 0.05) || near(who(hid), ep.home, 3)) errors.push(`episodes: ${mode} ${worldId}: ${where}: he is not at his place to hide: ${JSON.stringify(hid)}`);
    await shot(`episode-${ep.id}-blink`);
    await g((i) => window.__game.episodes[i].holdBlink(false), ep.i);
    if (!(await gameUntil((i) => !window.__game.episodes[i].state().blink, ep.i, REACTS))) errors.push(`episodes: ${mode} ${worldId}: ${where}: the dim did not end`);
    if ((await startsOf(ep.lines.go)) <= go0) errors.push(`episodes: ${mode} ${worldId}: ${where}: "${ep.lines.go}" was not said as he went`);
    await gameUntil(() => !window.__game.speaking, null, 15);
    // by his home the action button gives a sign: his talk is off while he hides (a pet's home: where the game began)
    const byHome = pet ? ep.meet : await clearBy(ep.home, 1.4);
    if (!byHome) fail(`${where}: no clear point by his home`);
    await stand(byHome);
    if (!(await button())) fail(`${where}: no action button by his home while he hides`);
    const label = await g(() => document.getElementById('btnAct').textContent);
    if (label !== ep.signLabel) errors.push(`episodes: ${mode} ${worldId}: ${where}: by his home the action button says "${label}", "${ep.signLabel}" expected: his talk is on while he hides`);
    // a sign from the middle of the town
    await stand(ep.meet);
    if (!(await button())) fail(`${where}: no action button "${ep.signLabel}" at ${JSON.stringify(ep.meet)} while he hides`);
    const here0 = await startsOf(ep.lines.here);
    await act();
    if (!(await gameUntil((i) => window.__game.episodes[i].state().signs === 1, ep.i, REACTS))) fail(`${where}: the action button gave no sign: ${JSON.stringify(await st())}`);
    if (!(await gameUntil(([k, n]) => Object.entries(window.__starts ?? {}).filter(([c]) => c.includes(k)).reduce((a, [, m]) => a + m, 0) > n, [ep.lines.here, here0], REACTS))) {
      errors.push(`episodes: ${mode} ${worldId}: ${where}: "${ep.lines.here}" was not said for a sign`);
    }
    await shot(`episode-${ep.id}-sign`);
    await gameUntil(() => !window.__game.speaking, null, 15);
    // she comes near him: found
    const by = await clearBy(at, ep.found - 0.6);
    if (!by) fail(`${where}: no clear point within ${ep.found} m of his place ${JSON.stringify(at)}`);
    const found0 = await startsOf(ep.lines.found);
    await stand(by);
    if (!(await gameUntil((i) => window.__game.episodes[i].state().end === 'found', ep.i, REACTS))) fail(`${where}: not found ${(ep.found - 0.6).toFixed(1)} m from him: ${JSON.stringify(await st())}`);
    if ((await startsOf(ep.lines.found)) <= found0) errors.push(`episodes: ${mode} ${worldId}: ${where}: "${ep.lines.found}" was not said as he was found`);
    const marked = await g(([w, id]) => window.__game.save.worlds[w]?.marks?.[id] ?? null, [worldId, ep.id]);
    if (marked?.v !== ep.values[0]) errors.push(`episodes: ${mode} ${worldId}: ${where}: the save's mark is ${JSON.stringify(marked)}, "${ep.values[0]}" expected`);
    await shot(`episode-${ep.id}-found`);
    if (!(await homeAgain(ep, 10))) {
      fail(`${where}: not home again after he was found: ${JSON.stringify(await st())}`);
    }
    await gameUntil(() => !window.__game.speaking, null, 15);
    // ---- a second game: the card again once she has walked away and come back, silently; over as she leaves the town ----
    await stand(ep.away);
    const ask1 = await startsOf(ep.lines.ask);
    await cardComes('the second game');
    if ((await startsOf(ep.lines.ask)) !== ask1) errors.push(`episodes: ${mode} ${worldId}: ${where}: "${ep.lines.ask}" said again in the visit`);
    const at2 = await plays('the second game');
    if (at2.id === at.id) errors.push(`episodes: ${mode} ${worldId}: ${where}: he hid at "${at.id}" twice running`);
    await stand(ep.away);
    if (!(await gameUntil((i) => { const s = window.__game.episodes[i].state(); return s.phase === 'home' && s.end === 'away'; }, ep.i, REACTS))) {
      fail(`${where}: the game is not over as she left the town: ${JSON.stringify(await st())}`);
    }
    // ---- ✕: the card off for the visit ----
    await cardComes('the third card');
    await tapOn(ep.close).catch((e) => fail(`${where}: its ✕ cannot be pressed: ${why(e)}`));
    if (!(await gameUntil((i) => { const s = window.__game.episodes[i].state(); return !s.open && s.declined; }, ep.i, REACTS))) fail(`${where}: ✕ did not put it off: ${JSON.stringify(await st())}`);
    await stand(ep.away); await stand(ep.meet); await gameSeconds(3);
    if ((await st()).open) errors.push(`episodes: ${mode} ${worldId}: ${where}: the card came again in the visit after ✕`);
    // told as it was: Imbir by his home in the town, a pet where the game began (its home by her side)
    const [he, home, place] = pet ? ['it', 'where the game began', 'the place of the game'] : ['he', 'by his home', 'the town'];
    console.log(`episode ${ep.id}: the card at ${ep.meet.x.toFixed(1)}, ${ep.meet.z.toFixed(1)} with "${ep.lines.ask}"; «play» - the dim, ${he} hid at "${at.id}", "${ep.signLabel}" ${home} and in ${place} (a sign, "${ep.lines.here}"), found ${(ep.found - 0.6).toFixed(1)} m off ("${ep.lines.found}", the mark "${marked?.v}"), ${pet ? 'back by her side' : 'home again'}; again after she walked away - at "${at2.id}", over as she left ${place}; ✕ - not again in the visit`);
    if (ep.places) await seekPlaces(ep, where);
  };
  /**
   * A pet's places to hide, each pictured (`places` [{ id, mark {x, z, up} }], `hideAt(id)` - a game begun there with no
   * card; the owlet of the forest, PLAY-60): from its `view` (else PLACE_VIEW m toward `meet`), the camera turned to it, a
   * picture of its quiet sign and one after «Подай знак!»; the sign on the screen, under no button and not under the
   * cat's bubble. Then she walks out: the game over.
   */
  const PLACE_VIEW = 4.5;
  const seekPlaces = async (ep, where) => {
    const seen = [];
    for (const p of ep.places) {
      // its own point of view (`view`), else PLACE_VIEW m toward where the game began
      const mid = ep.meet, dx = mid.x - p.mark.x, dz = mid.z - p.mark.z, l = Math.hypot(dx, dz) || 1;
      const from = p.view ?? { x: p.mark.x + (dx / l) * PLACE_VIEW, z: p.mark.z + (dz / l) * PLACE_VIEW };
      await stand(from);
      await g(([i, id]) => window.__game.episodes[i].hideAt(id), [ep.i, p.id]);
      if (!(await gameUntil(([i, id]) => { const s = window.__game.episodes[i].state(); return s.phase === 'hidden' && s.at?.id === id && !s.blink; }, [ep.i, p.id], REACTS))) {
        fail(`${where}: no game at "${p.id}": ${JSON.stringify(await epState(ep.i))}`);
      }
      // the camera looks along the place's `face` (from a `view` aside: she is not between the camera and the sign), else at it
      await g(([f, a, face]) => { window.__game.cam.yaw = face ?? Math.atan2(-(a.x - f.x), -(a.z - f.z)); window.__game.hero.heading = window.__game.cam.yaw + Math.PI; }, [from, p.mark, p.view ? p.face : null]);
      await gameUntil(() => !window.__game.speaking, null, 15);
      await gameSeconds(2.5);
      await shot(`episode-${ep.id}-place-${p.id}`);
      if (!(await button())) fail(`${where}: no action button "${ep.signLabel}" by "${p.id}"`);
      await act();
      await gameSeconds(0.7);
      // where the sign is on the screen now, and what covers it
      const on = await g((m) => {
        // the glade is about level: the sign's height over her feet
        const V = window.__game.THREE.Vector3, q = new V(m.x, window.__game.hero.root.position.y + m.up, m.z).project(window.__game.camera);
        const x = (q.x + 1) / 2 * innerWidth, y = (1 - q.y) / 2 * innerHeight, inside = q.z < 1 && x >= 0 && x <= innerWidth && y >= 0 && y <= innerHeight;
        const under = ['btnAct', 'bubble'].filter((id) => { const e = document.getElementById(id); if (!e || e.classList.contains('hidden')) return false; const r = e.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; });
        return { x: Math.round(x), y: Math.round(y), inside, under };
      }, p.mark);
      await shot(`episode-${ep.id}-place-${p.id}-sign`);
      if (!on.inside || on.under.length) errors.push(`episodes: ${mode} ${worldId}: ${where}: the sign of "${p.id}" seen from ${JSON.stringify(from)} is ${on.inside ? `under ${on.under.join(', ')}` : 'off the screen'} (${on.x}, ${on.y})`);
      seen.push(`${p.id} at ${on.x}, ${on.y}`);
      await gameUntil(() => !window.__game.speaking, null, 15);
      await stand(ep.away);
      if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'home', ep.i, REACTS))) fail(`${where}: the game at "${p.id}" is not over as she left: ${JSON.stringify(await epState(ep.i))}`);
    }
    console.log(`episode ${ep.id}: its places pictured, each sign on the screen after «${ep.signLabel}»: ${seen.join('; ')}`);
  };
  /**
   * An episode "show" (step 4e, the ledge by the pier of the Sky Islands, PLAY-62): a wonder of the world that opens as
   * she comes to `meet` (in game time), and an action button there (`showLabel`) to show it to its resident: his line
   * (`lines.show`) and the mark (`values[0]`); the thing shown on the screen (`look` {x, y, z}), under no button and not
   * under the cat's bubble; walked `away`, it closes; back at `meet` - open again, no button in the visit. state() ->
   * { due, open, mark, told, sail, ledge }. After the reload (step 6b) the mark stands and what it changed (`sail`) is there.
   */
  const showEpisode = async (ep, where) => {
    const st = () => epState(ep.i);
    await stand(ep.meet);
    await g(([f, a]) => { window.__game.cam.yaw = Math.atan2(-(a.x - f.x), -(a.z - f.z)); window.__game.hero.heading = window.__game.cam.yaw + Math.PI; }, [ep.meet, ep.look]);
    // a card that comes up while she stands there (a slow runner: an achievement held for a calm screen) holds the world -
    // the cloud thins only while she is free; closed on the way, as the other kinds do
    if (!(await comesClosingCards((i) => window.__game.episodes[i].state().open, ep.i, REACTS + 5, where))) fail(`${where}: it did not open at ${JSON.stringify(ep.meet)}: ${JSON.stringify(await st())}; the screen: ${JSON.stringify(await g(SCREEN_NOW))}`);
    await gameUntil(() => !window.__game.speaking, null, 15);
    await gameSeconds(0.5);
    await shot(`episode-${ep.id}-open`);
    if (!(await button())) fail(`${where}: no action button at ${JSON.stringify(ep.meet)} while it is open`);
    const label = await g(() => document.getElementById('btnAct').textContent);
    if (label !== ep.showLabel) errors.push(`episodes: ${mode} ${worldId}: ${where}: the action button says "${label}", "${ep.showLabel}" expected`);
    // where it is on the screen, and what covers it
    const on = await g((m) => {
      const q = new window.__game.THREE.Vector3(m.x, m.y, m.z).project(window.__game.camera);
      const x = (q.x + 1) / 2 * innerWidth, y = (1 - q.y) / 2 * innerHeight, inside = q.z < 1 && x >= 0 && x <= innerWidth && y >= 0 && y <= innerHeight;
      const under = ['btnAct', 'bubble'].filter((id) => { const e = document.getElementById(id); if (!e || e.classList.contains('hidden')) return false; const r = e.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; });
      return { x: Math.round(x), y: Math.round(y), inside, under };
    }, ep.look);
    if (!on.inside || on.under.length) errors.push(`episodes: ${mode} ${worldId}: ${where}: what it shows is ${on.inside ? `under ${on.under.join(', ')}` : 'off the screen'} (${on.x}, ${on.y})`);
    const said0 = await startsOf(ep.lines.show);
    await act();
    if (!(await gameUntil(([i, v]) => { const s = window.__game.episodes[i].state(); return s.mark === v && s.told; }, [ep.i, ep.values[0]], REACTS))) fail(`${where}: the action button did not show it: ${JSON.stringify(await st())}`);
    if (!(await gameUntil(([k, n]) => Object.entries(window.__starts ?? {}).filter(([c]) => c.includes(k)).reduce((a, [, m]) => a + m, 0) > n, [ep.lines.show, said0], REACTS))) {
      errors.push(`episodes: ${mode} ${worldId}: ${where}: "${ep.lines.show}" was not said as she showed it`);
    }
    const marked = await g(([w, id]) => window.__game.save.worlds[w]?.marks?.[id] ?? null, [worldId, ep.id]);
    if (marked?.v !== ep.values[0]) errors.push(`episodes: ${mode} ${worldId}: ${where}: the save's mark is ${JSON.stringify(marked)}, "${ep.values[0]}" expected`);
    if (!(await gameUntil((i) => window.__game.episodes[i].state().sail, ep.i, REACTS))) errors.push(`episodes: ${mode} ${worldId}: ${where}: no sail spread after it was shown: ${JSON.stringify(await st())}`);
    // the picture of what it changed: turned to `after` (the airship with its sail)
    if (ep.after) { await g(([f, a]) => { window.__game.cam.yaw = Math.atan2(-(a.x - f.x), -(a.z - f.z)); }, [ep.meet, ep.after]); await gameSeconds(1.5); }
    await shot(`episode-${ep.id}-shown`);
    await gameUntil(() => !window.__game.speaking, null, 15);
    // walked away it closes; back, it opens again with no button in the visit
    await stand(ep.away);
    if (!(await gameUntil((i) => !window.__game.episodes[i].state().open, ep.i, REACTS))) errors.push(`episodes: ${mode} ${worldId}: ${where}: it did not close as she walked away: ${JSON.stringify(await st())}`);
    await stand(ep.meet);
    if (!(await gameUntil((i) => window.__game.episodes[i].state().open, ep.i, REACTS))) errors.push(`episodes: ${mode} ${worldId}: ${where}: it did not open again as she came back`);
    await gameSeconds(1);
    const again = await g(() => { const b = document.getElementById('btnAct'); return b && !b.classList.contains('hidden') ? b.textContent : null; });
    if (again === ep.showLabel) errors.push(`episodes: ${mode} ${worldId}: ${where}: the action button shows it again in the visit`);
    console.log(`episode ${ep.id}: open at ${ep.meet.x.toFixed(1)}, ${ep.meet.z.toFixed(1)}, seen at ${on.x}, ${on.y}; «${ep.showLabel}» - "${ep.lines.show}", the mark "${marked?.v}", the sail spread; closed as she walked away, open again with no button in the visit`);
  };
  /**
   * An episode of the kind "jelly" (the Sweet Land's trampoline, the customer's word of 2026-12-17): `meet` - where the cat's
   * card comes, `edge` - by its button, `away` - off the play, `lookLabel` - the button's words; state() -> { active, level,
   * topLevel, bounces, goods, tops, topDone, open, cue, held, mark }. The pass: the card comes once and ✕ puts it off for the
   * day; the button takes her onto it; jumps pressed at the ring's closing (the real button or key) climb to the top level
   * and the top sweet, 3 ⭐ once; the camera, the boost button and the cue are given back on stepping off; the second play
   * of the day gives no stars and no card comes. Held under ?debug: let go here, held again and the day and mark put back.
   */
  /**
   * The sky's leap «Хто далі» (src/worlds/sky/leap-play.ts): kind "leap". state() -> { phase, u, flightT, visit, farthest, lastM,
   * lastRecord, flags, mark, cue, lit, camLook, open }; ep: meet, start, deck, away, press { early, near, mid, far }, reach,
   * line, windowFrom, windowTo, lookLabel, backLabel. The press is made in the page, in the frame after she stands at `u` of
   * the deck (a request from here comes frames later on a slow runner, and she has run on): the event the button listens to.
   */
  const leapEpisode = async (ep, where) => {
    const st = () => epState(ep.i);
    const stars = () => g(() => window.__game.save.stars);
    const was = await g(() => ({ mark: window.__game.save.leap ?? null }));
    await g(() => { delete window.__game.save.leap; window.__game.leap.day('2026-12-07'); window.__game.leap.wait(Number('1')); window.__game.leap.release(); });
    const problem = (m) => errors.push(`episodes: ${mode} ${worldId}: ${where}: ${m}`);
    const cardUp = () => !!document.querySelector('#trade:not(.hidden) #leapCard');
    const actionShown = () => g(() => { const b = document.getElementById('btnAct'); return b.classList.contains('hidden') ? null : b.textContent; });
    /** Stands her on the deck at `u` (`onDeck`), lets two frames pass, and presses jump in the page: `lit` - the button lit in that frame. */
    const pressAt = async (u) => {
      await stand(onDeck(u));
      return page.evaluate((touch) => new Promise((done) => {
        const b = document.getElementById('btnJump');
        let n = 0;
        const look = () => {
          if (++n < 3) return requestAnimationFrame(look);
          const lit = b.classList.contains('play-cue');
          if (touch) b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 9, pointerType: 'touch' }));
          else { dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true, cancelable: true })); dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', bubbles: true })); }
          done({ lit });
        };
        requestAnimationFrame(look);
      }), touch);
    };
    const onDeck = (u) => ({ x: ep.deck.x + ep.dir.x * (u - 0.5), z: ep.deck.z + ep.dir.z * (u - 0.5) });
    try {
      // ---- the cat's card, once: ✕ puts it off for the day ----
      await stand(ep.meet);
      if (!(await comesClosingCards(cardUp, null, 20, where))) fail(`${where}: the cat's card did not come at ${JSON.stringify(ep.meet)}: ${JSON.stringify(await st())}; the screen: ${JSON.stringify(await g(SCREEN_NOW))}`);
      await gameSeconds(1); await shot(`episode-${ep.id}-card`);
      await tapOn('#leapNo').catch((e) => fail(`${where}: its ✕ cannot be pressed: ${why(e)}`));
      if (await gameUntil(cardUp, null, 3)) problem('after ✕ the card came again the same day');
      // ---- the button by the deck takes her onto it ----
      await stand(ep.start);
      if (!(await button())) fail(`${where}: no action button by the deck at ${JSON.stringify(ep.start)}: ${JSON.stringify(await st())}`);
      const label = await g(() => document.getElementById('btnAct').textContent);
      if (label !== ep.lookLabel) problem(`the action button says "${label}", "${ep.lookLabel}" expected`);
      await act();
      if (!(await gameUntil((i) => window.__game.episodes[i].state().phase !== 'off', ep.i, 15))) fail(`${where}: the button did not take her onto the deck: ${JSON.stringify(await st())}`);
      await gameSeconds(1.5); await shot(`episode-${ep.id}-run`);
      const on = await g(() => ({ look: window.__game.leap.state().camLook, boostHidden: document.getElementById('btnBoost')?.classList.contains('hidden') ?? null, jump: !document.getElementById('btnJump').classList.contains('hidden') }));
      if (!on.look) problem('on the deck the camera is not its own (camLook)');
      if (on.boostHidden === false) problem('on the deck the boost button is shown');
      if (!on.jump) problem('on the deck there is no jump button');
      // ---- no other button of action on the deck: it would lie by the jump's ----
      for (const u of [1, 4, ep.press.near, ep.line, ep.windowTo, 12.2]) {
        await stand(onDeck(u));
        const shown = await actionShown();
        if (shown) problem(`on the deck at ${u} m a button of action "${shown}" is shown by the jump`);
      }
      // ---- a jump long before the window is only a jump ----
      const stars0 = await stars();
      await pressAt(ep.press.early); await gameSeconds(1.4);
      const early = await st();
      if (early.phase !== 'run' || early.visit !== 0 || early.flags.length) problem(`a jump long before the window led her over the clouds: ${JSON.stringify(early)}`);
      // ---- a short jump in the window: over the clouds, a flag, the cat's word, three stars (once) ----
      const r1 = await pressAt(ep.press.near);
      if (!r1.lit) problem('the jump button is not lit in the window');
      if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'flight' && window.__game.episodes[i].state().flightT > 0.4, ep.i, 6))) fail(`${where}: no flight after a jump in the window: ${JSON.stringify(await st())}`);
      const fl = await g(() => ({ act: !document.getElementById('btnAct').classList.contains('hidden'), jump: !document.getElementById('btnJump').classList.contains('hidden'), boost: !document.getElementById('btnBoost').classList.contains('hidden'), look: window.__game.leap.state().camLook }));
      if (fl.act) problem('in flight a button of action is shown');
      if (fl.boost) problem('in flight the boost button is shown');
      if (!fl.look) problem('in flight the camera is not its own');
      await shot(`episode-${ep.id}-flight`);
      if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'field', ep.i, 8))) fail(`${where}: the flight did not end on the field: ${JSON.stringify(await st())}`);
      await gameSeconds(0.8); await shot(`episode-${ep.id}-landing`);
      const a = await st();
      if (a.flags.length !== 1 || a.lastM < ep.reach.min || a.lastM > ep.reach.min + 3) problem(`a short jump should land ${ep.reach.min}-${ep.reach.min + 3} m past the line: ${JSON.stringify(a)}`);
      if (a.lastRecord) problem('the first jump of all is called a record');
      if (a.mark?.best !== a.lastM) problem(`the best is not kept: ${JSON.stringify(a.mark)}`);
      if ((await stars()) - stars0 !== 3) problem(`the first jump of a day gave ${(await stars()) - stars0} stars, 3 expected`);
      // the only button on the field is «Назад»
      const field = await actionShown();
      if (field !== ep.backLabel) problem(`on the field the button of action says "${field}", "${ep.backLabel}" expected`);
      // ---- «Назад»: she slides back to the deck ----
      await act();
      if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'run', ep.i, 8))) fail(`${where}: «Назад» did not bring her back to the deck: ${JSON.stringify(await st())}`);
      if ((await st()).u > 3) problem(`back, she stands ${(await st()).u} m along the deck, near its start expected`);
      // ---- a far jump at the line: farther, a record, gold; no more stars ----
      const stars1 = await stars();
      const r2 = await pressAt(ep.press.far);
      if (!r2.lit) problem('the jump button is not lit at the line');
      if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'field', ep.i, 10))) fail(`${where}: the far jump did not come down on the field: ${JSON.stringify(await st())}`);
      await gameSeconds(0.8); await shot(`episode-${ep.id}-gold`);
      const b = await st();
      if (b.flags.length !== 2 || b.flags.filter((x) => x.gold).length !== 1 || !b.flags.some((x) => !x.gold && x.m === a.lastM) || b.lastM <= a.lastM || b.lastM < ep.reach.max - 1) problem(`a jump at the line should be farther than ${a.lastM} m and near ${ep.reach.max}: ${JSON.stringify(b)}`);
      if (!b.lastRecord) problem('a farther jump is not called a record');
      if ((await stars()) !== stars1) problem(`a record changed the stars: ${stars1} -> ${await stars()}`);
      if (b.mark?.best !== b.lastM) problem(`the best is not kept: ${JSON.stringify(b.mark)}`);
      const golds = b.flags.filter((x) => x.gold);
      if (golds.length !== 1 || golds[0].m !== b.lastM || b.flags.some((x) => !x.gold && x.m >= b.lastM)) problem(`the gold flag is not on the farthest leap: ${JSON.stringify(b.flags)}`);
      const saved = await g(() => { try { return JSON.parse(localStorage.getItem('amw-save')).leap ?? null; } catch { return null; } });
      if (saved?.best !== b.lastM) problem(`the best is not in the stored save: ${JSON.stringify(saved)}`);
      // ---- the game taken from her on the field (a talk, a task) and given back: «Назад» is there, and works ----
      await g(() => window.__game.leap.busy(true));
      await gameSeconds(1.2);
      const held = await st();
      if (held.phase !== 'field') problem(`the game taken from her on the field ended the play: ${JSON.stringify(held)}`);
      await g(() => window.__game.leap.busy(false));
      await gameSeconds(0.6);
      const again = await actionShown();
      if (again !== ep.backLabel) problem(`the game given back on the field, the button of action says "${again}", "${ep.backLabel}" expected`);
      // ---- a short jump after the far one: red, the gold stays on the far one; no record, no stars ----
      await act();
      if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'run', ep.i, 8))) fail(`${where}: «Назад» (second) did not bring her back`);
      const stars2 = await stars();
      await pressAt(ep.press.near);
      if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'field', ep.i, 10))) fail(`${where}: the third jump did not come down on the field: ${JSON.stringify(await st())}`);
      const c = await st();
      if (c.flags.length !== 3 || c.lastRecord || c.flags.filter((x) => x.gold).length !== 1 || c.flags.find((x) => x.gold).m !== b.lastM || c.flags.find((x) => !x.gold).m !== c.lastM) problem(`a short jump after the far one: the gold flag stays on ${b.lastM} m, a red one on the short: ${JSON.stringify(c.flags)}`);
      if ((await stars()) !== stars2) problem('a short jump later in the day changed the stars');
      // ---- a run to the end of the deck without a jump: the bumper stops her, the line flashes ----
      await act();
      if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'run', ep.i, 8))) fail(`${where}: «Назад» (third) did not bring her back`);
      await g(([x, z]) => window.__game.walkTo(x, z), [ep.deck.x + ep.dir.x * 14, ep.deck.z + ep.dir.z * 14]);
      if (!(await gameUntil((i) => window.__game.episodes[i].state().cue > 0.9, ep.i, 12))) problem(`ran to the end of the deck, the line did not flash: ${JSON.stringify(await st())}`);
      const end = await st();
      if (end.phase !== 'run' || end.u > 12.6 || end.flags.length !== 3) problem(`the bumper did not hold her on the deck: ${JSON.stringify(end)}`);
      // ---- leaving in the middle: the play is given back, no fine ----
      await stand(ep.away);
      if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'off', ep.i, REACTS))) fail(`${where}: she left the deck, the play goes on: ${JSON.stringify(await st())}`);
      const off = await g(() => ({ look: window.__game.leap.state().camLook, over: window.__game.leap.state().camOver, lit: document.getElementById('btnJump').classList.contains('play-cue') }));
      if (off.look || off.over || off.lit) problem(`left, the camera or the cue is not given back: ${JSON.stringify(off)}`);
      // ---- the next visit: the gold flag stands on her best from the first step, nothing else of the last visit ----
      await stand(ep.start);
      if (!(await button())) fail(`${where}: no action button by the deck for the next visit`);
      await act();
      if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'run', ep.i, 15))) fail(`${where}: the next visit did not begin: ${JSON.stringify(await st())}`);
      const next = await st();
      if (next.flags.length !== 1 || !next.flags[0].gold || next.flags[0].m !== b.lastM) problem(`the next visit does not start with the gold flag on her best (${b.lastM} m): ${JSON.stringify(next.flags)}`);
      await shot(`episode-${ep.id}-best`);
      await stand(ep.away);
      if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'off', ep.i, REACTS))) fail(`${where}: she left the deck, the play goes on: ${JSON.stringify(await st())}`);
      await g(() => { window.__game.leap.day('2026-12-08'); });
      await stand(ep.meet);
      if (await gameUntil(cardUp, null, 4)) problem('she has played it, and the cat asks again');
      console.log(`episode ${ep.id}: the card once and put off, the button, no other button on the deck or in flight, a jump too early, a short one (${a.lastM} m, +3 ⭐ once), «Назад», a far one (${b.lastM} m, the record, gold), the bumper and the line, leaving, no card after`);
    } finally {
      await g((w) => { const L = window.__game.leap; L.hold(); L.day(null); L.wait(null); if (w.mark) window.__game.save.leap = w.mark; else delete window.__game.save.leap; }, was);
    }
  };
  /**
   * The sea's chase with the dolphin (src/worlds/sea/dolphin-play.ts): kind "dolphin". state() -> { phase, swapped, dolphin,
   * ahead, plays, finished, touches, quits, teases, leaps, trail, trailPaid, spin, free, mark, shown, open, held, camLook, cue,
   * jumpHidden }; ep: start, meet, near, away, end, lines { how, swap, end }, lookLabel. The pass: the cat's card once (✕ puts it
   * off), the button by the dolphin, no other button and no jump button in the play, the boost free and lit; unboosted she is
   * left behind and it teases her, boosted she catches it (the roles swap, «Тепер тікай!»), it catches her along the way (a
   * touch takes nothing: she spins), boosted she swims along the way to the end: the leap over her, 3 ⭐ once besides the trail's
   * stars (at least one taken), a leap up at a bend seen; leaving the way or a
   * taken game ends it quietly; the second finish of the day gives no stars; the card does not come again.
   * Held under ?debug: let go here, held again and the day and mark put back.
   */
  const dolphinEpisode = async (ep, where) => {
    const st = () => epState(ep.i);
    const stars = () => g(() => window.__game.save.stars);
    const was = await g(() => ({ mark: window.__game.save.dolphin ?? null }));
    await g(() => { const D = window.__game.dolphin; delete window.__game.save.dolphin; D.day('2026-12-07'); D.wait(Number('1')); D.release(); });
    const problem = (m) => errors.push(`episodes: ${mode} ${worldId}: ${where}: ${m}`);
    const cardUp = () => !!document.querySelector('#trade:not(.hidden) #dolphinCard');
    const actionShown = () => g(() => { const b = document.getElementById('btnAct'); return b.classList.contains('hidden') ? null : b.textContent; });
    /** She swims by herself (the game's own walk) after the dolphin (`follow`) or to a place, until the play is at `until`. */
    const swim = (aim, until, seconds) => gameUntil(([aim, until]) => {
      const G = window.__game, s = G.dolphin.state();
      if (aim === 'follow') { if (s.dolphin) G.walkTo(s.dolphin.x, s.dolphin.z); } else if (aim === 'ahead') G.walkTo(s.ahead.x, s.ahead.z); else G.walkTo(aim.x, aim.z);
      return until === 'swapped' ? s.swapped : until === 'touches2' ? s.touches >= 2 : until === 'end' ? s.phase === 'jump' || s.phase === 'cheer' || s.phase === null : s.phase === until;
    }, [aim, until], seconds);
    /** Takes the play by the button of the dolphin. */
    const begin = async (what) => {
      await stand(ep.near);
      if (!(await button())) fail(`${where}: ${what}: no action button by the dolphin at ${JSON.stringify(ep.near)}: ${JSON.stringify(await st())}`);
      const label = await g(() => document.getElementById('btnAct').textContent);
      if (label !== ep.lookLabel) problem(`${what}: the action button says "${label}", "${ep.lookLabel}" expected`);
      await act();
      if (!(await gameUntil((i) => window.__game.episodes[i].state().phase !== null, ep.i, 6))) fail(`${where}: ${what}: the button did not begin the play: ${JSON.stringify(await st())}`);
    };
    try {
      // ---- the cat's card, once: ✕ puts it off for the day ----
      await stand(ep.meet);
      if (!(await comesClosingCards(cardUp, null, 20, where))) fail(`${where}: the cat's card did not come at ${JSON.stringify(ep.meet)}: ${JSON.stringify(await st())}; the screen: ${JSON.stringify(await g(SCREEN_NOW))}`);
      await gameSeconds(1); await shot(`episode-${ep.id}-card`);
      await tapOn('#dolphinNo').catch((e) => fail(`${where}: its ✕ cannot be pressed: ${why(e)}`));
      if (await gameUntil(cardUp, null, 3)) problem('after ✕ the card came again the same day');
      // ---- the button by the dolphin: the play ----
      const how0 = await startsOf(ep.lines.how), swap0 = await startsOf(ep.lines.swap), end0 = await startsOf(ep.lines.end);
      const stars0 = await stars();
      await begin('the first play');
      await gameSeconds(1.5); await shot(`episode-${ep.id}-start`);
      const on = await g(() => ({ look: window.__game.dolphin.state().camLook, free: window.__game.dolphin.state().free, jumpHidden: window.__game.dolphin.state().jumpHidden, cue: window.__game.dolphin.state().cue, boostHidden: document.getElementById('btnBoost')?.classList.contains('hidden') ?? null }));
      if (!on.look) problem('in the play the camera is not its own (camLook)');
      if (!on.free) problem('in the play the boost is not free');
      if (!on.jumpHidden) problem('in the play the jump button is shown: the play holds her height');
      if (!on.cue || on.boostHidden) problem(`in the play the boost button is not the lit one: ${JSON.stringify(on)}`);
      if (await actionShown()) problem(`in the play a button of action "${await actionShown()}" is shown`);
      if ((await startsOf(ep.lines.how)) <= how0) problem(`"${ep.lines.how}" was not said at the start`);
      // ---- the first half: unboosted she is left behind and it teases her; boosted she catches it, the roles swap ----
      if (!(await swim('follow', 'tease', 40))) fail(`${where}: left behind unboosted, the dolphin did not turn to tease her: ${JSON.stringify(await st())}`);
      await gameSeconds(0.5); await shot(`episode-${ep.id}-tease`);
      await page.keyboard.down('ShiftLeft');
      try {
        if (!(await swim('follow', 'swapped', 80))) fail(`${where}: boosted, she did not catch the dolphin in the first half: ${JSON.stringify(await st())}`);
      } finally { await page.keyboard.up('ShiftLeft'); }
      await gameSeconds(0.7); await shot(`episode-${ep.id}-touch`);
      if (!(await gameUntil(([k, n]) => Object.entries(window.__starts ?? {}).filter(([c]) => c.includes(k)).reduce((a, [, m]) => a + m, 0) > n, [ep.lines.swap, swap0], REACTS + 6))) problem(`"${ep.lines.swap}" was not said at the touch`);
      // ---- the second half: it catches her, a touch of its nose takes nothing ----
      // the stars of the trail are hers as she swims through them: every count of stars below leaves them out
      const own = async () => (await stars()) - (await st()).trailPaid;
      const mid = await own();
      if (!(await swim('ahead', 'touches2', 60))) fail(`${where}: the dolphin did not catch her in the second half: ${JSON.stringify(await st())}`);
      if (!(await st()).spin) problem(`the dolphin's tickle did not spin her: ${JSON.stringify(await st())}`);
      await gameSeconds(0.6); await shot(`episode-${ep.id}-round`);
      if ((await own()) !== mid) problem(`a touch of the dolphin's nose changed the stars: ${mid} -> ${await own()}`);
      if ((await st()).phase === null) problem(`a touch of the dolphin's nose ended the play: ${JSON.stringify(await st())}`);
      // ---- boosted to the end of the way: the jump, three stars once; the boost took none ----
      await page.keyboard.down('ShiftLeft');
      try {
        if (!(await swim('ahead', 'end', 80))) fail(`${where}: she did not come to the end of the way: ${JSON.stringify(await st())}`);
      } finally { await page.keyboard.up('ShiftLeft'); }
      await gameSeconds(1.2); await shot(`episode-${ep.id}-jump`);
      if (!(await gameUntil((i) => window.__game.episodes[i].state().finished >= 1, ep.i, 6))) fail(`${where}: the end of the way did not finish the play: ${JSON.stringify(await st())}`);
      const first = await st();
      if ((await stars()) - stars0 - first.trailPaid !== 3) problem(`the first play of a day gave ${(await stars()) - stars0 - first.trailPaid} stars besides the trail's ${first.trailPaid}, 3 expected (the boost is free, a touch takes nothing)`);
      if (!first.trail || first.trailPaid < 1) problem(`the first play had no trail of stars, or she took none of it: ${JSON.stringify(first)}`);
      if (first.leaps < 1) problem(`the dolphin did not leap up at a bend of the way: ${JSON.stringify(first)}`);
      if (first.teases < 1) problem(`the dolphin never teased her: ${JSON.stringify(first)}`);
      if ((await startsOf(ep.lines.end)) <= end0) problem(`"${ep.lines.end}" was not said at the end`);
      if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === null, ep.i, 12))) fail(`${where}: the gladness at the end did not stop: ${JSON.stringify(await st())}`);
      const off = await g(() => ({ look: window.__game.dolphin.state().camLook, cue: window.__game.dolphin.state().cue, free: window.__game.dolphin.state().free, mark: window.__game.save.dolphin ?? null }));
      if (off.look || off.cue || off.free) problem(`after the play the camera, the cue or the free boost is not given back: ${JSON.stringify(off)}`);
      const saved = await g(() => { try { return JSON.parse(localStorage.getItem('amw-save')).dolphin ?? null; } catch { return null; } });
      if (!saved?.paid || saved.played !== true) problem(`the mark is not in the stored save: ${JSON.stringify(saved)}`);
      // ---- leaving the way, a game taken from her: the play ends quietly, nothing is lost ----
      const stars1 = await stars();
      await begin('the second play');
      await stand(ep.away);
      if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === null, ep.i, REACTS))) fail(`${where}: she left the way, the play goes on: ${JSON.stringify(await st())}`);
      await begin('the third play');
      await g(() => window.__game.dolphin.busy(true));
      if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === null, ep.i, REACTS))) fail(`${where}: the game taken from her, the play goes on: ${JSON.stringify(await st())}`);
      await g(() => window.__game.dolphin.busy(false));
      if ((await st()).quits < 2) problem(`two plays left quietly, quits: ${(await st()).quits}`);
      // ---- the second finish of the day: no stars ----
      await begin('the fourth play');
      await gameSeconds(1.6);
      await stand(ep.end);
      if (!(await gameUntil((i) => window.__game.episodes[i].state().finished >= 2, ep.i, 6))) fail(`${where}: the second play did not finish at the end: ${JSON.stringify(await st())}`);
      // no stars of the day twice; fewer catches of the dolphin than the first play - her record, two stars (src/game/records.ts)
      const fourth = await st(), rec = fourth.tickles < first.tickles;
      if (rec !== (fourth.records === 1) || fourth.best !== Math.min(first.tickles, fourth.tickles)) problem(`the record of the catches is wrong: the first play ${first.tickles}, the fourth ${JSON.stringify(fourth)}`);
      if ((await stars()) - stars1 !== (rec ? 2 : 0)) problem(`the second finish of the day gave ${(await stars()) - stars1} stars, ${rec ? '2 (the record\'s)' : 'none'} expected`);
      await gameUntil((i) => window.__game.episodes[i].state().phase === null, ep.i, 12);
      // ---- she has played it: the cat asks no more ----
      await g(() => { window.__game.dolphin.day('2026-12-08'); });
      await stand(ep.meet);
      if (await gameUntil(cardUp, null, 4)) problem('she has played it, and the cat asks again');
      console.log(`episode ${ep.id}: the card once and put off, the button, no other button and no jump button in the play, the boost free and lit, left behind it teased her, boosted she caught it (the roles swap), it caught her (a touch takes nothing, she spun), boosted to the end (the leap over her, +3 ⭐ once besides ${first.trailPaid} of the trail; ${first.leaps} leap(s) up at the bends), leaving and a taken game, the second finish gives no stars`);
    } finally {
      await g((w) => { const D = window.__game.dolphin; D.hold(); D.day(null); D.wait(null); if (w.mark) window.__game.save.dolphin = w.mark; else delete window.__game.save.dolphin; }, was);
    }
  };
  const jellyEpisode = async (ep, where) => {
    const st = () => epState(ep.i);
    const stars = () => g(() => window.__game.save.stars);
    const was = await g(() => ({ mark: window.__game.save.jelly ?? null }));
    await g(() => { delete window.__game.save.jelly; window.__game.jelly.day('2026-12-07'); window.__game.jelly.wait(Number('1')); window.__game.jelly.release(); });
    const problem = (m) => errors.push(`episodes: ${mode} ${worldId}: ${where}: ${m}`);
    const jump = () => (touch ? tapOn('#btnJump') : page.keyboard.press('Space'));
    // The press at the ring is made in the page, in the frame that sees the ring close (a request from here comes frames
    // later on a slow runner, and the moment is gone): the event the button listens to (pointerdown; Space on a computer);
    // `lit` - whether the button was lit in that same frame. The first jump and the picture are real, apart from it.
    const pressAtRing = (tries) => page.evaluate(([touch, limit]) => new Promise((done) => {
      const G = window.__game, t0 = G.time, b = document.getElementById('btnJump');
      let armed = false;   // the ring of the jump before is let go first: a press is for the ring that closes next, not for the one that closed
      const look = () => {
        if (G.time - t0 > limit) return done({ pressed: false, lit: false });
        const j = G.jelly.state();
        if (j.cue < 0.2) armed = true;
        if (armed && j.cue > 0.55) {
          const lit = b.classList.contains('play-cue');
          if (touch) b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 9, pointerType: 'touch' }));
          else { dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true, cancelable: true })); dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', bubbles: true })); }
          return done({ pressed: true, lit });
        }
        requestAnimationFrame(look);
      };
      look();
    }), [touch, tries]);
    const cardUp = () => !!document.querySelector('#trade:not(.hidden) #jellyCard');
    try {
      // ---- the cat's card, once: ✕ puts it off for the day ----
      await stand(ep.meet);
      if (!(await comesClosingCards(cardUp, null, 20, where))) fail(`${where}: the cat's card did not come at ${JSON.stringify(ep.meet)}: ${JSON.stringify(await st())}; the screen: ${JSON.stringify(await g(SCREEN_NOW))}`);
      await gameSeconds(1); await shot(`episode-${ep.id}-card`);
      await tapOn('#jellyNo').catch((e) => fail(`${where}: its ✕ cannot be pressed: ${why(e)}`));
      if (await gameUntil(cardUp, null, 3)) problem('after ✕ the card came again the same day');
      // ---- the button takes her onto it ----
      await stand(ep.edge);
      if (!(await button())) fail(`${where}: no action button by the jelly at ${JSON.stringify(ep.edge)}: ${JSON.stringify(await st())}`);
      const label = await g(() => document.getElementById('btnAct').textContent);
      if (label !== ep.lookLabel) problem(`the action button says "${label}", "${ep.lookLabel}" expected`);
      await act();
      if (!(await gameUntil((i) => window.__game.episodes[i].state().active, ep.i, 15))) fail(`${where}: the button did not take her onto it: ${JSON.stringify(await st())}`);
      await gameSeconds(1.5); await shot(`episode-${ep.id}-on`);
      const on = await g(() => ({ look: window.__game.jelly.state().camLook, boostHidden: document.getElementById('btnBoost')?.classList.contains('hidden') ?? null, jump: !document.getElementById('btnJump').classList.contains('hidden') }));
      if (!on.look) problem('on the jelly the camera is not its own (camLook)');
      if (on.boostHidden === false) problem('on the jelly the boost button is shown');
      if (!on.jump) problem('on the jelly there is no jump button');
      // ---- jumps pressed at the closing of the ring: each good one is a level higher, to the top sweet ----
      const stars0 = await stars();
      let lit = null;
      await jump(); await gameSeconds(0.3);   // the first jump from standing, by the real button or key, starts the bouncing; the ring comes with the fall
      if (!(await gameUntil(() => window.__game.jelly.state().cue > 0.55, null, 12))) fail(`${where}: no ring to look at: ${JSON.stringify(await st())}`);
      await shot(`episode-${ep.id}-cue`);   // this jump is left as it is: the picture is not the press
      for (let n = 0; n < 24 && !(await st()).topDone; n++) {
        const r = await pressAtRing(12);
        if (!r.pressed) fail(`${where}: no ring to press at (try ${n + 1}): ${JSON.stringify(await st())}`);
        if (lit !== false) lit = r.lit;     // lit at the first ring pressed, and at every one after it
        await gameSeconds(0.4);
        if ((await st()).level >= 4) await shot(`episode-${ep.id}-highest`);
      }
      if (lit !== true) problem('the jump button is not lit with the ring');
      const top = await st();
      if (!top.topDone || top.goods < 3) fail(`${where}: the top sweet was not reached: ${JSON.stringify(top)}`);
      await gameSeconds(0.6); await shot(`episode-${ep.id}-sweet`);
      if ((await stars()) - stars0 !== 3) problem(`the first play of a day gave ${(await stars()) - stars0} stars, 3 expected`);
      // ---- stepping off gives everything back, with no fine ----
      await stand(ep.away);
      if (!(await gameUntil((i) => !window.__game.episodes[i].state().active, ep.i, REACTS))) fail(`${where}: stepped off, the play goes on: ${JSON.stringify(await st())}`);
      const off = await g(() => ({ look: window.__game.jelly.state().camLook, over: window.__game.jelly.state().camOver, cue: document.getElementById('btnJump').classList.contains('play-cue') }));
      if (off.look || off.over || off.cue) problem(`stepped off, the camera or the cue is not given back: ${JSON.stringify(off)}`);
      // ---- the second play of the day: for the fun of it, no stars, and the cat does not ask ----
      const stars1 = await stars();
      await stand(ep.edge);
      if (!(await button())) fail(`${where}: no button for the second play`);
      await act();
      if (!(await gameUntil((i) => window.__game.episodes[i].state().active, ep.i, 15))) fail(`${where}: the second play did not begin: ${JSON.stringify(await st())}`);
      await jump(); await gameSeconds(0.3);
      for (let n = 0; n < 24 && !(await st()).topDone; n++) {
        if (!(await pressAtRing(12)).pressed) break;
        await gameSeconds(0.4);
      }
      if ((await stars()) !== stars1) problem(`the second play of a day changed the stars: ${stars1} -> ${await stars()}`);
      await stand(ep.away);
      await g(() => { window.__game.jelly.day('2026-12-08'); });
      await stand(ep.meet);
      if (await gameUntil(cardUp, null, 4)) problem('she has played it, and the cat asks again');
      console.log(`episode ${ep.id}: the card once and put off, the button, ${top.bounces} jumps to the top sweet (+3 ⭐ once), the camera and the cue given back, the second play for nothing, no card after`);
    } finally {
      await g((w) => { const J = window.__game.jelly; J.hold(); J.day(null); J.wait(null); if (w.mark) window.__game.save.jelly = w.mark; else delete window.__game.save.jelly; }, was);
    }
  };
  /**
   * An episode "fence" (Imbir and the case of the bitten fence, the Sweet Land, 2026-12-07; src/worlds/sweet/fence-play.ts):
   * at `meet` the action button `lookLabel` - his ask (`lines.ask`), the three bitten planks float out (`lines.try`); real
   * taps: the one bitten for beauty and one of the pair - they do not fit, back in their places; walked `away` - it starts
   * over (no mark). Again: the pair - the round window, Zheleyka's nose (`lines.nose`), his owning up (`lines.own`), the
   * icing gone; `lines.windows`, two planks of the fence tapped - their windows; `doneLabel` - his cookie through a window
   * (`lines.cookie`), the mark (the planks' numbers), the controls hers. state() -> { due, phase, picked, joined, mark,
   * windows, said, busy, icing, nose, floats, planks }. After the reload (step 6b): the windows kept, not due.
   */
  const fenceEpisode = async (ep, where) => {
    const st = () => epState(ep.i);
    const said = async (k, n0, what) => {
      if (!(await gameUntil(([k, n]) => Object.entries(window.__starts ?? {}).filter(([c]) => c.includes(k)).reduce((a, [, m]) => a + m, 0) > n, [k, n0], REACTS + 8))) {
        errors.push(`episodes: ${mode} ${worldId}: ${where}: ${what}: "${k}" was not said`);
      }
    };
    // a real tap on a point of the world: the camera turned to it, on the screen and on the canvas
    const tapAtPoint = async (p, what) => {
      await g((p) => { const h = window.__game.hero.root.position; window.__game.cam.yaw = Math.atan2(-(p.x - h.x), -(p.z - h.z)); }, p);
      await gameSeconds(0.6);
      const on = await g((p) => {
        const q = new window.__game.THREE.Vector3(p.x, p.y, p.z).project(window.__game.camera);
        const x = (q.x * 0.5 + 0.5) * innerWidth, y = (-q.y * 0.5 + 0.5) * innerHeight, e = q.z < 1 ? document.elementFromPoint(x, y) : null;
        return { x, y, on: q.z < 1 && Math.abs(q.x) <= 1 && Math.abs(q.y) <= 1, under: e ? e.id || e.localName : 'nothing' };
      }, p);
      if (!on.on) fail(`${where}: ${what}: off the screen: ${JSON.stringify(on)}`);
      if (on.under !== 'c') fail(`${where}: ${what}: cannot be tapped at ${Math.round(on.x)},${Math.round(on.y)}: there is "${on.under}"`);
      if (touch) await page.touchscreen.tap(on.x, on.y); else await page.mouse.click(on.x, on.y);
    };
    const floatOf = async (plank) => (await st()).floats.find((f) => f.plank === plank);
    const look = async (what) => {
      await stand(ep.meet);
      if (!(await button())) fail(`${where}: ${what}: no action button before the fence at ${JSON.stringify(ep.meet)}: ${JSON.stringify(await st())}`);
      const label = await g(() => document.getElementById('btnAct').textContent);
      if (label !== ep.lookLabel) fail(`${where}: ${what}: the action button says "${label}", "${ep.lookLabel}" expected`);
      const ask0 = await startsOf(ep.lines.ask), try0 = await startsOf(ep.lines.try);
      await act();
      await said(ep.lines.ask, ask0, what);
      if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'try', ep.i, REACTS + 10))) fail(`${where}: ${what}: the planks did not float out: ${JSON.stringify(await st())}`);
      await said(ep.lines.try, try0, what);
      await gameUntil(() => !window.__game.speaking, null, 15);
    };
    // ---- the first: a pair that does not fit, then she walks away - it starts over ----
    await look('the first look');
    await tapAtPoint(await floatOf(ep.beauty), 'the plank bitten for beauty');
    await tapAtPoint(await floatOf(ep.pair[0]), 'a plank of the pair');
    await gameSeconds(0.6);
    if ((await st()).joined || (await st()).phase !== 'try') errors.push(`episodes: ${mode} ${worldId}: ${where}: a pair that does not fit made a window: ${JSON.stringify(await st())}`);
    await shot(`episode-${ep.id}-planks`);
    await stand(ep.away);
    if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'idle', ep.i, REACTS))) fail(`${where}: walked away, it did not start over: ${JSON.stringify(await st())}`);
    if ((await st()).mark !== null) errors.push(`episodes: ${mode} ${worldId}: ${where}: a mark left by a scene given up`);
    // ---- again, to the end ----
    await look('the second look');
    const nose0 = await startsOf(ep.lines.nose), own0 = await startsOf(ep.lines.own), win0 = await startsOf(ep.lines.windows);
    await tapAtPoint(await floatOf(ep.pair[0]), 'the first of the pair');
    await tapAtPoint(await floatOf(ep.pair[1]), 'the second of the pair');
    if (!(await gameUntil((i) => window.__game.episodes[i].state().joined, ep.i, REACTS))) fail(`${where}: the pair did not make a window: ${JSON.stringify(await st())}`);
    await gameSeconds(0.4);
    await shot(`episode-${ep.id}-nose`);
    await said(ep.lines.nose, nose0, 'Zheleyka\'s nose');
    await said(ep.lines.own, own0, 'his owning up');
    if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'windows', ep.i, 25))) fail(`${where}: no windows to set: ${JSON.stringify(await st())}`);
    await said(ep.lines.windows, win0, 'the windows');
    if ((await st()).icing) errors.push(`episodes: ${mode} ${worldId}: ${where}: the icing still on his cheek after he owned up`);
    await gameUntil(() => !window.__game.speaking, null, 15);
    // a tap is taken by the next frame of the game: each one waited for before the next
    for (const n of [1, 4]) {
      await tapAtPoint((await st()).planks[n], `the plank ${n} of the fence`);
      if (!(await gameUntil(([i, n]) => window.__game.episodes[i].state().windows.includes(n), [ep.i, n], REACTS))) fail(`${where}: the plank ${n} tapped, no window in it: ${JSON.stringify(await st())}`);
    }
    if (JSON.stringify((await st()).windows) !== '[1,4]') fail(`${where}: two planks tapped, the windows ${JSON.stringify((await st()).windows)}`);
    await shot(`episode-${ep.id}-windows`);
    await stand(ep.meet);
    if (!(await button())) fail(`${where}: no «${ep.doneLabel}» with windows set: ${JSON.stringify(await st())}`);
    const label = await g(() => document.getElementById('btnAct').textContent);
    if (label !== ep.doneLabel) fail(`${where}: the action button says "${label}", "${ep.doneLabel}" expected`);
    const cookie0 = await startsOf(ep.lines.cookie);
    await act();
    await said(ep.lines.cookie, cookie0, 'his cookie');
    await gameSeconds(0.5);
    await shot(`episode-${ep.id}-cookie`);
    if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'done', ep.i, 30))) fail(`${where}: the scene did not end: ${JSON.stringify(await st())}`);
    const s = await st();
    const marked = await g(([w, id]) => window.__game.save.worlds[w]?.marks?.[id] ?? null, [worldId, ep.id]);
    if (marked?.v !== '1,4' || s.mark !== '1,4') errors.push(`episodes: ${mode} ${worldId}: ${where}: the save's mark is ${JSON.stringify(marked)}, "1,4" expected`);
    if (s.busy) errors.push(`episodes: ${mode} ${worldId}: ${where}: the controls not hers after the case`);
    const order = [ep.lines.ask, ep.lines.try, ep.lines.nose, ep.lines.own, ep.lines.windows, ep.lines.cookie];
    if (JSON.stringify(s.said) !== JSON.stringify(order)) errors.push(`episodes: ${mode} ${worldId}: ${where}: the words came ${JSON.stringify(s.said)}, ${JSON.stringify(order)} expected`);
    if (s.due) errors.push(`episodes: ${mode} ${worldId}: ${where}: still due once the windows are set`);
    await gameUntil(() => !window.__game.speaking, null, 15);
    console.log(`episode ${ep.id}: «${ep.lookLabel}» - "${ep.lines.ask}", the planks; a pair that does not fit swayed back; walked away it started over; again: the pair - a round window, Zheleyka's nose, "${ep.lines.own}", two windows by taps, «${ep.doneLabel}» - "${ep.lines.cookie}", the mark "${marked?.v}"`);
  };
  /**
   * An episode "postcard" (Chirika's own letter of the Sky Islands, 2026-12-07; src/worlds/sky/postcard-play.ts): at `meet`
   * the action button `helpLabel` - her sadness (`lines.ask`), the cat (`lines.pick`) and the card of three pictures; a
   * real tap on one - the envelope with its signs (`lines.signs`), her map (`lines.map`); walked `away` then, it starts
   * over (no mark). Again: the third picture, and a real tap on the bag at her side - after a breath her «Мені?..»
   * (`lines.mine`), the picture shown, her joy (`lines.open`), the mark (that picture), the corner in her bag, the
   * controls hers. state() -> { due, phase, picked, mark, said, busy, bag, corner, glowing }. After the reload (step 6b):
   * the mark, the corner, not due.
   */
  const postcardEpisode = async (ep, where) => {
    const st = () => epState(ep.i);
    const said = async (k, n0, what) => {
      if (!(await gameUntil(([k, n]) => Object.entries(window.__starts ?? {}).filter(([c]) => c.includes(k)).reduce((a, [, m]) => a + m, 0) > n, [k, n0], REACTS + 5))) {
        errors.push(`episodes: ${mode} ${worldId}: ${where}: ${what}: "${k}" was not said`);
      }
    };
    // the button, her sadness, the card; a real tap on the picture `k`; the envelope and her map
    const toTheBag = async (k, what) => {
      await stand(ep.meet);
      if (!(await button())) fail(`${where}: ${what}: no action button before her at ${JSON.stringify(ep.meet)}: ${JSON.stringify(await st())}`);
      const label = await g(() => document.getElementById('btnAct').textContent);
      if (label !== ep.helpLabel) fail(`${where}: ${what}: the action button before her says "${label}", "${ep.helpLabel}" expected`);
      const ask0 = await startsOf(ep.lines.ask), pick0 = await startsOf(ep.lines.pick);
      await act();
      await said(ep.lines.ask, ask0, what);
      if (!(await gameUntil(() => !!document.querySelector('#trade:not(.hidden) #postCard'), null, REACTS + 15))) fail(`${where}: ${what}: no card of the pictures: ${JSON.stringify(await st())}`);
      await said(ep.lines.pick, pick0, what);
      await gameSeconds(1);
      await shot(`episode-${ep.id}-card`);
      const signs0 = await startsOf(ep.lines.signs), map0 = await startsOf(ep.lines.map);
      const at = await g((k) => { const b = document.querySelectorAll('#postCard button[data-picture]')[k]?.getBoundingClientRect(); return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null; }, k);
      if (!at) fail(`${where}: ${what}: no picture ${k} on the card`);
      if (touch) await page.touchscreen.tap(at.x, at.y); else await page.mouse.click(at.x, at.y);
      if (!(await gameUntil(([i, k]) => window.__game.episodes[i].state().picked === ['sun', 'flower', 'heart'][k], [ep.i, k], REACTS))) fail(`${where}: ${what}: a tap on the picture ${k} did not pick it: ${JSON.stringify(await st())}`);
      await said(ep.lines.signs, signs0, what);
      // her map comes after the cat's line of the signs is over (some 6 s of its clip): wait for its step first
      if (!(await gameUntil((i) => ['map', 'bag'].includes(window.__game.episodes[i].state().phase), ep.i, 25))) fail(`${where}: ${what}: her map did not come: ${JSON.stringify(await st())}`);
      await said(ep.lines.map, map0, what);
      if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'bag', ep.i, 25))) fail(`${where}: ${what}: she did not wait for the bag: ${JSON.stringify(await st())}`);
    };
    // ---- the first: to the bag, then she walks away - it starts over ----
    await toTheBag(0, 'the first letter');
    await stand(ep.away);
    if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'idle', ep.i, REACTS))) fail(`${where}: walked away at the bag, it did not start over: ${JSON.stringify(await st())}`);
    if ((await st()).mark !== null) errors.push(`episodes: ${mode} ${worldId}: ${where}: a mark left by a scene given up: ${JSON.stringify(await st())}`);
    // ---- again, to the end: the heart, a real tap on her bag ----
    await toTheBag(2, 'the second letter');
    await gameUntil(() => !window.__game.speaking, null, 15);
    const on = await g((i) => {
      const b = window.__game.episodes[i].state().bag, p = new window.__game.THREE.Vector3(b.x, b.y, b.z).project(window.__game.camera);
      const x = (p.x * 0.5 + 0.5) * innerWidth, y = (-p.y * 0.5 + 0.5) * innerHeight, e = p.z < 1 ? document.elementFromPoint(x, y) : null;
      return { x, y, on: p.z < 1 && Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1, under: e ? e.id || e.localName : 'nothing' };
    }, ep.i);
    if (!on.on) fail(`${where}: her bag is off the screen: ${JSON.stringify(on)}`);
    if (on.under !== 'c') fail(`${where}: her bag cannot be tapped at ${Math.round(on.x)},${Math.round(on.y)}: there is "${on.under}"`);
    await shot(`episode-${ep.id}-bag`);
    const mine0 = await startsOf(ep.lines.mine), open0 = await startsOf(ep.lines.open);
    if (touch) await page.touchscreen.tap(on.x, on.y); else await page.mouse.click(on.x, on.y);
    if (!(await gameUntil((i) => window.__game.episodes[i].state().phase !== 'bag', ep.i, REACTS))) fail(`${where}: a tap on her bag did not take: ${JSON.stringify(await st())}`);
    await said(ep.lines.mine, mine0, 'her «Мені?»');
    await said(ep.lines.open, open0, 'the letter opened');
    await gameSeconds(0.5);
    await shot(`episode-${ep.id}-open`);
    if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'done', ep.i, 40))) fail(`${where}: the scene did not end: ${JSON.stringify(await st())}`);
    const s = await st();
    const marked = await g(([w, id]) => window.__game.save.worlds[w]?.marks?.[id] ?? null, [worldId, ep.id]);
    if (marked?.v !== 'heart' || s.mark !== 'heart') errors.push(`episodes: ${mode} ${worldId}: ${where}: the save's mark is ${JSON.stringify(marked)}, "heart" expected`);
    if (!s.corner) errors.push(`episodes: ${mode} ${worldId}: ${where}: no corner of the picture in her bag`);
    if (s.busy) errors.push(`episodes: ${mode} ${worldId}: ${where}: the controls not hers after the letter`);
    const order = [ep.lines.ask, ep.lines.pick, ep.lines.signs, ep.lines.map, ep.lines.mine, ep.lines.open];
    if (JSON.stringify(s.said) !== JSON.stringify(order)) errors.push(`episodes: ${mode} ${worldId}: ${where}: the words came ${JSON.stringify(s.said)}, ${JSON.stringify(order)} expected`);
    if (s.due) errors.push(`episodes: ${mode} ${worldId}: ${where}: still due once the postcard is hers`);
    await gameUntil(() => !window.__game.speaking, null, 15);
    console.log(`episode ${ep.id}: «${ep.helpLabel}» - "${ep.lines.ask}", the card of three pictures, one by a tap, the signs, her map; walked away it started over; again: the heart, a tap on her bag - "${ep.lines.mine}", "${ep.lines.open}", the mark "${marked?.v}", the corner in her bag`);
  };
  /**
   * An episode "voyage" (Pantsyr's voyage at the captain's porthole of the Underwater Kingdom, 2026-12-07;
   * src/worlds/sea/voyage-play.ts): at `meet` behind him the action button `inviteLabel` - his wish (`lines.ask`), the
   * hold's fade, she by its big porthole, the cat (`lines.pick`) and the card of the two acts; a real tap on one, then a
   * real tap on the glass - the first act; walked `away` (to the hold's door) then, it starts over (no mark, the friends
   * home). Again: the lighthouse first; a knock - Iskorka (`lines.light`, `lines.lightSeen`); a knock - Bulk and his bubbles
   * (`lines.bubbles`, `lines.bubblesSeen`); Kleshnya with the seaweed (`lines.monster`, `lines.monsterSeen`); his turn
   * (`lines.turn`), the three in the window; the mark "light,bubbles", the seaweed on the ring, the controls hers, he home
   * once she is out. state() -> { due, phase, order, mark, said, busy, inside, glass, glowing, weed, weedOnRing, held,
   * pantsyrAt, view }. After the reload (step 6b): the mark, the seaweed on the ring in the hold, not due.
   */
  const voyageEpisode = async (ep, where) => {
    const st = () => epState(ep.i);
    const said = async (k, n0, what) => {
      if (!(await gameUntil(([k, n]) => Object.entries(window.__starts ?? {}).filter(([c]) => c.includes(k)).reduce((a, [, m]) => a + m, 0) > n, [k, n0], REACTS + 8))) {
        errors.push(`episodes: ${mode} ${worldId}: ${where}: ${what}: "${k}" was not said`);
      }
    };
    // the button, his wish, the hold, the card; a real tap on the act `k`
    const toTheGlass = async (k, what, picture) => {
      await stand(ep.meet);
      if (!(await button())) fail(`${where}: ${what}: no action button behind him at ${JSON.stringify(ep.meet)}: ${JSON.stringify(await st())}`);
      const label = await g(() => document.getElementById('btnAct').textContent);
      if (label !== ep.inviteLabel) fail(`${where}: ${what}: the action button behind him says "${label}", "${ep.inviteLabel}" expected`);
      const ask0 = await startsOf(ep.lines.ask), pick0 = await startsOf(ep.lines.pick);
      await act();
      await said(ep.lines.ask, ask0, what);
      if (!(await gameUntil(() => !!document.querySelector('#trade:not(.hidden) #voyageCard'), null, REACTS + 20))) fail(`${where}: ${what}: no card of the acts: ${JSON.stringify(await st())}`);
      const s = await st();
      if (!s.inside || !s.held.includes('pantsyr') || !s.view) fail(`${where}: ${what}: not in the hold by the porthole with him: ${JSON.stringify(s)}`);
      await said(ep.lines.pick, pick0, what);
      await gameSeconds(1);
      if (picture) await shot(`episode-${ep.id}-card`);
      const at = await g((k) => { const b = document.querySelectorAll('#voyageCard button[data-act]')[k]?.getBoundingClientRect(); return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null; }, k);
      if (!at) fail(`${where}: ${what}: no act ${k} on the card`);
      if (touch) await page.touchscreen.tap(at.x, at.y); else await page.mouse.click(at.x, at.y);
      if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'knock', ep.i, REACTS))) fail(`${where}: ${what}: a tap on the act ${k} did not take: ${JSON.stringify(await st())}`);
      await gameUntil(() => !window.__game.speaking, null, 15);
    };
    // a real tap on the glass of the porthole: the sign to the friends
    const knock = async (what) => {
      if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'knock', ep.i, 40))) fail(`${where}: ${what}: the glass does not wait for a knock: ${JSON.stringify(await st())}`);
      const on = await g((i) => {
        const b = window.__game.episodes[i].state().glass, p = new window.__game.THREE.Vector3(b.x, b.y, b.z).project(window.__game.camera);
        const x = (p.x * 0.5 + 0.5) * innerWidth, y = (-p.y * 0.5 + 0.5) * innerHeight, e = p.z < 1 ? document.elementFromPoint(x, y) : null;
        return { x, y, on: p.z < 1 && Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1, under: e ? e.id || e.localName : 'nothing' };
      }, ep.i);
      if (!on.on) fail(`${where}: ${what}: the porthole is off the screen: ${JSON.stringify(on)}`);
      if (on.under !== 'c') fail(`${where}: ${what}: the porthole cannot be tapped at ${Math.round(on.x)},${Math.round(on.y)}: there is "${on.under}"`);
      if (touch) await page.touchscreen.tap(on.x, on.y); else await page.mouse.click(on.x, on.y);
      if (!(await gameUntil((i) => window.__game.episodes[i].state().phase !== 'knock', ep.i, REACTS))) fail(`${where}: ${what}: a knock on the glass did not take: ${JSON.stringify(await st())}`);
    };
    // ---- the first: the bubbles, a knock, then she walks to the hold's door - it starts over ----
    await toTheGlass(1, 'the first voyage', true);
    const bub0 = await startsOf(ep.lines.bubbles);
    await knock('the first knock');
    await said(ep.lines.bubbles, bub0, 'the first voyage');
    await stand(ep.away);
    if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'idle', ep.i, REACTS))) fail(`${where}: walked to the door, it did not start over: ${JSON.stringify(await st())}`);
    let s = await st();
    if (s.mark !== null) errors.push(`episodes: ${mode} ${worldId}: ${where}: a mark left by a voyage given up: ${JSON.stringify(s)}`);
    if (s.held.length || s.view) errors.push(`episodes: ${mode} ${worldId}: ${where}: the friends or the camera not given back after a voyage given up: ${JSON.stringify(s)}`);
    await gameUntil(() => !window.__game.speaking, null, 15);
    // ---- again, to the end: the lighthouse first ----
    await toTheGlass(0, 'the second voyage', false);
    const l0 = await startsOf(ep.lines.light), ls0 = await startsOf(ep.lines.lightSeen), b0 = await startsOf(ep.lines.bubbles), bs0 = await startsOf(ep.lines.bubblesSeen);
    await knock('the lighthouse');
    await said(ep.lines.light, l0, 'the lighthouse');
    await gameSeconds(0.4);
    await shot(`episode-${ep.id}-light`);
    await said(ep.lines.lightSeen, ls0, 'the lighthouse seen');
    await knock('the bubbles');
    await said(ep.lines.bubbles, b0, 'the bubbles');
    await gameSeconds(0.4);
    await shot(`episode-${ep.id}-bubbles`);
    await said(ep.lines.bubblesSeen, bs0, 'the bubbles seen');
    const m0 = await startsOf(ep.lines.monster), ms0 = await startsOf(ep.lines.monsterSeen), t0 = await startsOf(ep.lines.turn);
    if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'monster', ep.i, 30))) fail(`${where}: no sea monster: ${JSON.stringify(await st())}`);
    await said(ep.lines.monster, m0, 'the sea monster');
    await gameSeconds(0.4);
    await shot(`episode-${ep.id}-monster`);
    await said(ep.lines.monsterSeen, ms0, 'the sea monster seen');
    await said(ep.lines.turn, t0, 'his turn');
    if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'wave', ep.i, 30))) fail(`${where}: the three did not come to the window: ${JSON.stringify(await st())}`);
    await gameSeconds(1.5);
    await shot(`episode-${ep.id}-wave`);
    if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'done', ep.i, 30))) fail(`${where}: the voyage did not end: ${JSON.stringify(await st())}`);
    s = await st();
    const marked = await g(([w, id]) => window.__game.save.worlds[w]?.marks?.[id] ?? null, [worldId, ep.id]);
    if (marked?.v !== 'light,bubbles' || s.mark !== 'light,bubbles') errors.push(`episodes: ${mode} ${worldId}: ${where}: the save's mark is ${JSON.stringify(marked)}, "light,bubbles" expected`);
    if (!s.weed || !s.weedOnRing) errors.push(`episodes: ${mode} ${worldId}: ${where}: no seaweed on the porthole's ring: ${JSON.stringify(s)}`);
    if (s.busy || s.view) errors.push(`episodes: ${mode} ${worldId}: ${where}: the controls or the camera not hers after the voyage: ${JSON.stringify(s)}`);
    if (JSON.stringify(s.held) !== '["pantsyr"]') errors.push(`episodes: ${mode} ${worldId}: ${where}: the friends not home, or he not in the hold, after the voyage: ${JSON.stringify(s.held)}`);
    const order = [ep.lines.ask, ep.lines.pick, ep.lines.light, ep.lines.lightSeen, ep.lines.bubbles, ep.lines.bubblesSeen, ep.lines.monster, ep.lines.monsterSeen, ep.lines.turn];
    if (JSON.stringify(s.said) !== JSON.stringify(order)) errors.push(`episodes: ${mode} ${worldId}: ${where}: the words came ${JSON.stringify(s.said)}, ${JSON.stringify(order)} expected`);
    if (s.due) errors.push(`episodes: ${mode} ${worldId}: ${where}: still due once the voyage is played`);
    await gameUntil(() => !window.__game.speaking, null, 15);
    // out of the hold: he is home again
    await stand(ep.meet);
    if (!(await gameUntil((i) => window.__game.episodes[i].state().held.length === 0, ep.i, REACTS))) errors.push(`episodes: ${mode} ${worldId}: ${where}: he did not go home as she left the hold: ${JSON.stringify(await st())}`);
    console.log(`episode ${ep.id}: «${ep.inviteLabel}» - "${ep.lines.ask}", the hold, the card of two acts, a knock on the glass; walked to the door it started over; again: the lighthouse, the bubbles, the sea monster, "${ep.lines.turn}", the three in the window, the mark "${marked?.v}", the seaweed on the ring, he home as she left`);
  };
  /**
   * An episode "school" (Pantsyr's school of the measures by the way to the ship, 2026-12-11; src/worlds/sea/school-play.ts,
   * src/game/school.ts): at `meet` - the bell - the action button `lessonLabel`; a lesson is four tasks of «Міри», each
   * answered by a real tap on the option the picture counts (the metres of a rope or the longer less the shorter, the
   * litres left in the barrel and the jugs, the kilograms of the weights). The first lesson of the day: `lines.start`,
   * the seal, a star, `lines.seal`, `lines.card` and the card's picture large (with the network; closed by a tap), the
   * first card of the sea; the second: `lines.again`, no star; the third closed by ✕ on its first task - nothing changes.
   * Then the book's page «Табель». state() -> { at, bell, on, lessons, days, cards, said, last }.
   */
  const schoolEpisode = async (ep, where) => {
    const st = () => epState(ep.i);
    const said = async (k, n0, what) => {
      if (!(await gameUntil(([k, n]) => Object.entries(window.__starts ?? {}).filter(([c]) => c.includes(k)).reduce((a, [, m]) => a + m, 0) > n, [k, n0], REACTS + 8))) {
        errors.push(`episodes: ${mode} ${worldId}: ${where}: ${what}: "${k}" was not said`);
      }
    };
    const begin = async (what) => {
      await stand(ep.meet);
      if (!(await comesClosingCards(() => !document.querySelector('#btnAct').classList.contains('hidden') && document.querySelector('#fanfare').classList.contains('hidden'), null, 15, where))) {
        fail(`${where}: ${what}: no action button at the bell ${JSON.stringify(ep.meet)}: ${JSON.stringify(await st())}; the screen: ${JSON.stringify(await g(SCREEN_NOW))}`);
      }
      const label = await g(() => document.getElementById('btnAct').textContent);
      if (label !== ep.lessonLabel) fail(`${where}: ${what}: the action button at the bell says "${label}", "${ep.lessonLabel}" expected`);
      const start0 = await startsOf(ep.lines.start);
      await act();
      if (!(await gameUntil((i) => window.__game.episodes[i].state().on, ep.i, REACTS))) fail(`${where}: ${what}: no lesson after «${label}»: ${JSON.stringify(await st())}`);
      await said(ep.lines.start, start0, what);
    };
    // the task of the measure open now: its answer counted from the picture, as a child counts it
    const taskUp = () => gameUntil(() => !document.querySelector('#task').classList.contains('hidden') && !!document.querySelector('#taskStage .ms-pic')
      && document.querySelector('#taskStage .ms-pic') !== window.__schoolPic
      && document.querySelectorAll('#taskOpts .opt').length === 4, null, REACTS + 20);
    const answerTap = async (what, k) => {
      if (!(await taskUp())) fail(`${where}: ${what}: task ${k + 1} of the lesson did not come: ${JSON.stringify(await st())}; the screen: ${JSON.stringify(await g(SCREEN_NOW))}`);
      await gameSeconds(0.6);
      if (k === 0 && what === 'the first lesson') await shot(`episode-${ep.id}-task`);
      const a = await g(() => {
        const st = document.querySelector('#taskStage'), cls = st.className, all = (r, q) => [...r.querySelectorAll(q)];
        let mode, answer;
        if (cls.includes('ms-len')) { mode = 'len'; const r = all(st, '.ms-rope').map((x) => all(x, '.ms-m').length); answer = r.length === 1 ? r[0] : r[0] - r[1]; }
        else if (cls.includes('ms-vol')) { mode = 'vol'; answer = all(st, '.ms-l').length - Number((st.querySelector('.ms-pour')?.textContent ?? '').replace(/\D/g, '') || 0) + all(st, '.ms-jug').length; }
        else { mode = 'mass'; answer = all(st, '.ms-w').reduce((s, w) => s + Number(w.dataset.kg), 0); }
        const b = all(document, '#taskOpts .opt').find((o) => Number(o.textContent.trim()) === answer), r = b?.getBoundingClientRect();
        window.__schoolPic = st.querySelector('.ms-pic');
        return { mode, answer, at: r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null };
      });
      if (!a.at) fail(`${where}: ${what}: task ${k + 1}: no option ${a.answer} for the ${a.mode} of the picture`);
      if (touch) await page.touchscreen.tap(a.at.x, a.at.y); else await page.mouse.click(a.at.x, a.at.y);
      // the next task's picture, or the panel closed (after the last one his words of the seal and the card go on in the
      // scene), or the lesson over; «А складніше зможеш?» put off, as the walkthrough does
      const next = await gameUntil(() => document.querySelector('#dare_no')?.offsetParent != null || !window.__game.episodes.find((e) => e.id === 'school').state().on
        || document.querySelector('#task').classList.contains('hidden')
        || (!!document.querySelector('#taskStage .ms-pic') && document.querySelector('#taskStage .ms-pic') !== window.__schoolPic), null, REACTS + 20);
      if (!next) fail(`${where}: ${what}: a tap on ${a.answer} did not end task ${k + 1}: ${JSON.stringify(await st())}`);
      if (await g(() => document.querySelector('#dare_no')?.offsetParent != null)) await tapOn('#dare_no').catch((e) => fail(`${where}: «Іншим разом» cannot be pressed: ${why(e)}`));
      return a.mode;
    };
    const lesson = async (what) => { const modes = []; for (let k = 0; k < 4; k++) modes.push(await answerTap(what, k)); return modes; };
    const s0 = await st(), stars0 = await g(() => window.__game.save.stars);
    if (s0.lessons !== 0 || s0.cards.length) fail(`${where}: the school is not new before its pass: ${JSON.stringify(s0)}`);
    // ---- the first lesson of the day: the seal, a star, the card ----
    const online = await g(() => navigator.onLine);
    await begin('the first lesson');
    const seal0 = await startsOf(ep.lines.seal), card0 = await startsOf(ep.lines.card);
    const modes = await lesson('the first lesson');
    if (JSON.stringify(modes.slice(0, 3)) !== '["len","vol","mass"]') errors.push(`episodes: ${mode} ${worldId}: ${where}: the first three tasks of a lesson are ${JSON.stringify(modes)}, len, vol, mass expected`);
    await said(ep.lines.seal, seal0, 'the seal');
    await said(ep.lines.card, card0, 'the card');
    if (online) {
      if (!(await gameUntil(() => !!document.querySelector('#drawingView:not(.hidden) img'), null, REACTS + 10))) errors.push(`episodes: ${mode} ${worldId}: ${where}: no card's picture large with the network`);
      else {
        await gameSeconds(1); await shot(`episode-${ep.id}-card`);
        const r = await g(() => { const b = document.querySelector('#drawingView').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + 12 }; });
        if (touch) await page.touchscreen.tap(r.x, r.y); else await page.mouse.click(r.x, r.y);
        if (!(await gameUntil(() => document.querySelector('#drawingView')?.classList.contains('hidden') !== false, null, REACTS))) errors.push(`episodes: ${mode} ${worldId}: ${where}: the card's picture does not close by a tap`);
      }
    }
    if (!(await comesClosingCards((i) => !window.__game.episodes[i].state().on && !window.__game.busy, ep.i, 40, where))) fail(`${where}: the first lesson did not end: ${JSON.stringify(await st())}`);
    let s = await st();
    const stars1 = await g(() => window.__game.save.stars);
    const stored = await g(() => window.__game.save.school?.sea ?? null);
    if (s.lessons !== 1 || s.days.length !== 1 || JSON.stringify(s.cards) !== '["dolphin"]' || s.last !== 'done') errors.push(`episodes: ${mode} ${worldId}: ${where}: after the first lesson ${JSON.stringify(s)}; 1 lesson, a day, the dolphin expected`);
    if (JSON.stringify(stored) !== JSON.stringify({ days: s.days, lessons: s.lessons, cards: s.cards })) errors.push(`episodes: ${mode} ${worldId}: ${where}: the save's school ${JSON.stringify(stored)} is not the school's ${JSON.stringify(s)}`);
    if (stars1 !== stars0 + 1) errors.push(`episodes: ${mode} ${worldId}: ${where}: the stars ${stars0} -> ${stars1} after the first lesson, one more expected`);
    await gameUntil(() => !window.__game.speaking, null, 15);
    // ---- the second lesson of the day: his word of learning more, no star ----
    const again0 = await startsOf(ep.lines.again), sealB = await startsOf(ep.lines.seal);
    await begin('the second lesson');
    await lesson('the second lesson');
    await said(ep.lines.again, again0, 'the second lesson');
    if (!(await comesClosingCards((i) => !window.__game.episodes[i].state().on && !window.__game.busy, ep.i, 40, where))) fail(`${where}: the second lesson did not end: ${JSON.stringify(await st())}`);
    s = await st();
    const stars2 = await g(() => window.__game.save.stars);
    if (s.lessons !== 2 || s.days.length !== 1 || s.cards.length !== 1) errors.push(`episodes: ${mode} ${worldId}: ${where}: after the second lesson ${JSON.stringify(s)}; 2 lessons, a day, one card expected`);
    if (stars2 !== stars1) errors.push(`episodes: ${mode} ${worldId}: ${where}: a star for the second lesson of the day (${stars1} -> ${stars2})`);
    if ((await startsOf(ep.lines.seal)) !== sealB) errors.push(`episodes: ${mode} ${worldId}: ${where}: the seal said again in the second lesson`);
    await gameUntil(() => !window.__game.speaking, null, 15);
    // ---- the third closed by ✕ on its first task: nothing changes ----
    await begin('the closed lesson');
    if (!(await taskUp())) fail(`${where}: the closed lesson: no task: ${JSON.stringify(await st())}`);
    await gameSeconds(0.6);
    await tapOn('#taskClose').catch((e) => fail(`${where}: ✕ of the lesson's task cannot be pressed: ${why(e)}`));
    if (!(await comesClosingCards((i) => !window.__game.episodes[i].state().on && !window.__game.busy, ep.i, 20, where))) fail(`${where}: ✕ did not end the lesson: ${JSON.stringify(await st())}`);
    s = await st();
    if (s.lessons !== 2 || s.last !== 'closed' || (await g(() => window.__game.save.stars)) !== stars2) errors.push(`episodes: ${mode} ${worldId}: ${where}: a lesson closed by ✕ changed the school or the stars: ${JSON.stringify(s)}`);
    // ---- the book: the page «Табель» ----
    await tapOn('#btnBook').catch((e) => fail(`${where}: the book cannot be opened: ${why(e)}`));
    if (!(await gameUntil(() => !document.querySelector('#book').classList.contains('hidden'), null, 15))) fail(`${where}: the book did not open`);
    await tapOn('#shelfPages [data-page=school]').catch((e) => fail(`${where}: no page «Табель» on the shelf: ${why(e)}`));
    if (!(await gameUntil(() => document.querySelector('#bookShelf')?.dataset.page === 'school' && document.querySelectorAll('#school .sc-seal:not(.sc-empty)').length > 0, null, 10))) errors.push(`episodes: ${mode} ${worldId}: ${where}: the page «Табель» shows no seal`);
    const page0 = await g(() => ({ seals: document.querySelectorAll('#school .sc-seal:not(.sc-empty)').length, cards: [...document.querySelectorAll('#school .sc-card.got')].map((b) => b.dataset.card), text: document.querySelector('#school').textContent }));
    if (page0.seals !== 1 || JSON.stringify(page0.cards) !== '["dolphin"]') errors.push(`episodes: ${mode} ${worldId}: ${where}: the page «Табель» shows ${page0.seals} seal(s) and the cards ${JSON.stringify(page0.cards)}; one seal and the dolphin expected`);
    await gameSeconds(0.6); await shot(`episode-${ep.id}-book`);
    await closeBook().catch((e) => fail(`${where}: the book cannot be closed: ${why(e)}`));
    console.log(`episode ${ep.id}: «${ep.lessonLabel}» - a lesson of ${modes.join(', ')} by real taps: the seal, a star, the dolphin${online ? ' large' : ''}; again: "${ep.lines.again}", no star; ✕ - nothing changed; the book's «Табель»: ${page0.seals} seal(s), the card(s) ${page0.cards.join(', ')}`);
  };
  /**
   * An episode "flight" (step 4e, Gromykhalo's first flight of the Sky Islands, 2026-12-07; src/worlds/sky/flight-play.ts):
   * at `meet` by him the action button `helpLabel` - his ask (`lines.ask`) and three little clouds off the edge; a real tap
   * on one - it glides to the edge (`lines.pick`); walked `away` then, it starts over (no cloud, the button by him again).
   * Again, she at `edge`: he comes there too, his fear (`lines.edge`) and the action button `cheerLabel` - his go
   * (`lines.go`), the controls held while he flies to the cloud, his cheer (`lines.done`), the mark (`values[0]`), he at
   * `home` (by the edge) and the controls back. state() -> { due, phase, picked, mark, said, busy, dragon, clouds }. After
   * the reload (step 6b): the mark, he at `home`, not due.
   */
  const flightEpisode = async (ep, where) => {
    const st = () => epState(ep.i);
    const said = async (k, n0, what) => {
      if (!(await gameUntil(([k, n]) => Object.entries(window.__starts ?? {}).filter(([c]) => c.includes(k)).reduce((a, [, m]) => a + m, 0) > n, [k, n0], REACTS + 5))) {
        errors.push(`episodes: ${mode} ${worldId}: ${where}: ${what}: "${k}" was not said`);
      }
    };
    const help = async (what) => {
      await stand(ep.meet);
      if (!(await button())) fail(`${where}: ${what}: no action button by him at ${JSON.stringify(ep.meet)}: ${JSON.stringify(await st())}`);
      const label = await g(() => document.getElementById('btnAct').textContent);
      if (label !== ep.helpLabel) fail(`${where}: ${what}: the action button by him says "${label}", "${ep.helpLabel}" expected`);
      const n0 = await startsOf(ep.lines.ask);
      await act();
      if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'ask', ep.i, REACTS))) fail(`${where}: ${what}: no clouds after «${ep.helpLabel}»: ${JSON.stringify(await st())}`);
      await said(ep.lines.ask, n0, what);
      const s = await st();
      if (s.clouds.filter((c) => c.shown).length !== 3) errors.push(`episodes: ${mode} ${worldId}: ${where}: ${what}: ${s.clouds.filter((c) => c.shown).length} clouds shown, 3 expected`);
    };
    // the camera turned to the cloud `k`, a real tap on it once she is free: it is picked
    const tapCloud = async (k, what) => {
      await gameUntil(() => !window.__game.busy && !window.__game.speaking, null, 15);
      await g(([i, k]) => { const c = window.__game.episodes[i].state().clouds[k], h = window.__game.hero.root.position; window.__game.cam.yaw = Math.atan2(-(c.x - h.x), -(c.z - h.z)); }, [ep.i, k]);
      await gameSeconds(1);
      const on = await g(([i, k]) => {
        const c = window.__game.episodes[i].state().clouds[k], p = new window.__game.THREE.Vector3(c.x, c.y, c.z).project(window.__game.camera);
        const x = (p.x * 0.5 + 0.5) * innerWidth, y = (-p.y * 0.5 + 0.5) * innerHeight, e = p.z < 1 ? document.elementFromPoint(x, y) : null;
        return { x, y, on: p.z < 1 && Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1, under: e ? e.id || e.localName : 'nothing' };
      }, [ep.i, k]);
      if (!on.on) fail(`${where}: ${what}: the cloud ${k} is off the screen with the camera turned to it: ${JSON.stringify(on)}`);
      if (on.under !== 'c') fail(`${where}: ${what}: the cloud ${k} cannot be tapped at ${Math.round(on.x)},${Math.round(on.y)}: there is "${on.under}"`);
      await shot(`episode-${ep.id}-clouds`);
      const n0 = await startsOf(ep.lines.pick);
      if (touch) await page.touchscreen.tap(on.x, on.y); else await page.mouse.click(on.x, on.y);
      if (!(await gameUntil(([i, k]) => { const s = window.__game.episodes[i].state(); return s.phase !== 'ask' && s.picked === k; }, [ep.i, k], REACTS))) fail(`${where}: ${what}: a tap on the cloud ${k} did not pick it: ${JSON.stringify(await st())}`);
      await said(ep.lines.pick, n0, what);
    };
    // ---- the first: help, a cloud picked, then she walks away - it starts over ----
    await help('the first help');
    await tapCloud(1, 'the first help');
    await stand(ep.away);
    if (!(await gameUntil((i) => { const s = window.__game.episodes[i].state(); return s.phase === 'idle' && s.clouds.every((c) => !c.shown); }, ep.i, REACTS))) {
      fail(`${where}: walked away with the cloud picked, it did not start over: ${JSON.stringify(await st())}`);
    }
    if ((await st()).mark !== null) errors.push(`episodes: ${mode} ${worldId}: ${where}: a mark left by a scene given up: ${JSON.stringify(await st())}`);
    // ---- again, to the end: help, the near cloud, to the edge, «you can do it», his flight ----
    await help('the second help');
    await tapCloud(0, 'the second help');
    const edge0 = await startsOf(ep.lines.edge);
    await stand(ep.edge);
    if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'edge', ep.i, 25))) fail(`${where}: at the edge he did not come to her: ${JSON.stringify(await st())}`);
    await said(ep.lines.edge, edge0, 'at the edge');
    await gameUntil(() => !window.__game.busy && !window.__game.speaking, null, 15);
    if (!(await button())) fail(`${where}: no action button at the edge: ${JSON.stringify(await st())}`);
    const cheer = await g(() => document.getElementById('btnAct').textContent);
    if (cheer !== ep.cheerLabel) fail(`${where}: the action button at the edge says "${cheer}", "${ep.cheerLabel}" expected`);
    await shot(`episode-${ep.id}-edge`);
    const go0 = await startsOf(ep.lines.go), done0 = await startsOf(ep.lines.done);
    await act();
    if (!(await gameUntil((i) => window.__game.episodes[i].state().busy, ep.i, REACTS))) errors.push(`episodes: ${mode} ${worldId}: ${where}: the controls were not held for his flight`);
    await said(ep.lines.go, go0, 'his go');
    if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'flight', ep.i, 15))) fail(`${where}: he did not fly: ${JSON.stringify(await st())}`);
    await gameSeconds(1.2);
    await shot(`episode-${ep.id}-flight`);
    await said(ep.lines.done, done0, 'on the cloud');
    if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'done', ep.i, 40))) fail(`${where}: the scene did not end: ${JSON.stringify(await st())}`);
    const s = await st();
    const marked = await g(([w, id]) => window.__game.save.worlds[w]?.marks?.[id] ?? null, [worldId, ep.id]);
    if (marked?.v !== ep.values[0]) errors.push(`episodes: ${mode} ${worldId}: ${where}: the save's mark is ${JSON.stringify(marked)}, "${ep.values[0]}" expected`);
    if (Math.hypot(s.dragon.x - ep.home.x, s.dragon.z - ep.home.z) > 0.3) errors.push(`episodes: ${mode} ${worldId}: ${where}: he stands at ${s.dragon.x}, ${s.dragon.z}, not at his new home ${JSON.stringify(ep.home)}`);
    if (await g(() => window.__game.busy)) errors.push(`episodes: ${mode} ${worldId}: ${where}: the controls not given back after his flight`);
    const order = [ep.lines.edge, ep.lines.go, ep.lines.done];
    if (JSON.stringify(s.said.slice(-3)) !== JSON.stringify(order)) errors.push(`episodes: ${mode} ${worldId}: ${where}: his words came ${JSON.stringify(s.said)}, ending ${JSON.stringify(order)} expected`);
    if (s.due) errors.push(`episodes: ${mode} ${worldId}: ${where}: still due once he has flown`);
    await gameUntil(() => !window.__game.speaking, null, 15);
    await shot(`episode-${ep.id}-flown`);
    console.log(`episode ${ep.id}: «${ep.helpLabel}» - "${ep.lines.ask}", three clouds, one picked by a tap; walked away it started over; again: the near cloud, to the edge with him - "${ep.lines.edge}", «${ep.cheerLabel}» - "${ep.lines.go}", his flight with the controls held, "${ep.lines.done}", the mark "${marked?.v}", he at his new home by the edge`);
  };
  /**
   * An episode "sprouts" (step 4e, Shustrik's accidental forest of the Enchanted Forest, 2026-12-07;
   * src/worlds/forest/sprouts-play.ts): held under ?debug, its `release` lets it go. Near the squirrel (`near`) his word of
   * the sprouts (`lines.hi`); at `meet`, the sprout on his tracks, his word of it (`lines.path`) and the action button
   * `helpLabel`: the sprout in her hands (`lines.where`), the `places` glow; walked `away` it goes back to the path (no
   * mark). Again, carried to the second place, the button `cheerLabel` there plants it (`<place>:moved`). `nextDay`: the
   * saplings, his word of them by him (`lines.saplings`, his word of a meeting again); away and `nextDay` again: as she comes
   * to him the hedgehog walks in, the controls held, his `lines.tour` and the hedgehog's `lines.answer`, the mark
   * `<place>:toured`, both home, the controls back. state() -> { done, phase, mark, tourDue, said, again, busy, held,
   * sprouts, trees, carried, glows, shustrik, kolyuchka }. After the reload: the mark kept, nothing due.
   */
  const sproutsEpisode = async (ep, where) => {
    const st = () => epState(ep.i);
    const said = async (k, n0, what, s = REACTS + 5) => {
      if (!(await gameUntil(([k, n]) => Object.entries(window.__starts ?? {}).filter(([c]) => c.includes(k)).reduce((a, [, m]) => a + m, 0) > n, [k, n0], s))) {
        errors.push(`episodes: ${mode} ${worldId}: ${where}: ${what}: "${k}" was not said`);
      }
    };
    const quiet = () => gameUntil(() => !window.__game.busy && !window.__game.speaking, null, 20);
    const by = (p, d) => { const dx = ep.meet.x - p.x, dz = ep.meet.z - p.z, l = Math.hypot(dx, dz) || 1; return { x: p.x + (dx / l) * d, z: p.z + (dz / l) * d }; };
    await g((i) => window.__game.episodes[i].release(), ep.i);
    // ---- his word, by him; the sprout on the path, its word and button ----
    const hi0 = await startsOf(ep.lines.hi);
    await stand(by(ep.near, 4.5));
    await said(ep.lines.hi, hi0, 'by him');
    await quiet();
    const path0 = await startsOf(ep.lines.path);
    await stand(ep.meet);
    await said(ep.lines.path, path0, 'by the sprout on the path');
    await quiet();
    await shot(`episode-${ep.id}-sprouts`);
    const take = async (what) => {
      if (!(await button())) fail(`${where}: ${what}: no action button by the sprout on the path: ${JSON.stringify(await st())}`);
      const label = await g(() => document.getElementById('btnAct').textContent);
      if (label !== ep.helpLabel) fail(`${where}: ${what}: the action button by the sprout says "${label}", "${ep.helpLabel}" expected`);
      const n0 = await startsOf(ep.lines.where);
      await act();
      if (!(await gameUntil((i) => { const s = window.__game.episodes[i].state(); return s.phase === 'carry' && s.carried && s.glows; }, ep.i, REACTS))) fail(`${where}: ${what}: the sprout is not in her hands: ${JSON.stringify(await st())}`);
      await said(ep.lines.where, n0, what);
    };
    await take('the first time');
    await quiet();
    await shot(`episode-${ep.id}-carry`);
    await stand(ep.away);
    if (!(await gameUntil((i) => { const s = window.__game.episodes[i].state(); return s.phase === 'wait' && !s.carried; }, ep.i, REACTS))) fail(`${where}: walked away with the sprout, it did not go back: ${JSON.stringify(await st())}`);
    if ((await st()).mark !== null) errors.push(`episodes: ${mode} ${worldId}: ${where}: a mark left by a sprout carried away: ${JSON.stringify(await st())}`);
    // ---- again, to the second place: planted ----
    await stand(ep.meet);
    await quiet();
    await take('the second time');
    const to = ep.places[1];
    await stand(to);
    await quiet();
    if (!(await button())) fail(`${where}: no action button at the place "${to.id}": ${JSON.stringify(await st())}`);
    const plant = await g(() => document.getElementById('btnAct').textContent);
    if (plant !== ep.cheerLabel) fail(`${where}: the action button at the place says "${plant}", "${ep.cheerLabel}" expected`);
    await act();
    if (!(await gameUntil(([i, v]) => window.__game.episodes[i].state().mark === v, [ep.i, `${to.id}:moved`], REACTS))) fail(`${where}: planting did not leave "${to.id}:moved": ${JSON.stringify(await st())}`);
    const moved = await g(([w, id]) => window.__game.save.worlds[w]?.marks?.[id] ?? null, [worldId, ep.id]);
    if (moved?.v !== `${to.id}:moved`) errors.push(`episodes: ${mode} ${worldId}: ${where}: the save's mark is ${JSON.stringify(moved)}, "${to.id}:moved" expected`);
    // ---- a day later: the saplings and his word of them ----
    await g((i) => window.__game.episodes[i].nextDay(), ep.i);
    if ((await st()).mark !== `${to.id}:saplings`) fail(`${where}: a day later no saplings: ${JSON.stringify(await st())}`);
    const grown0 = await startsOf(ep.lines.saplings);
    await stand(by(ep.near, 4.5));
    await said(ep.lines.saplings, grown0, 'by the saplings');
    const s1 = await st();
    if (!s1.trees || JSON.stringify(s1.again) !== JSON.stringify([ep.lines.saplings])) errors.push(`episodes: ${mode} ${worldId}: ${where}: the saplings: ${JSON.stringify(s1)}`);
    await quiet();
    await g(() => { const h = window.__game.hero.root.position; window.__game.cam.yaw = Math.atan2(-(-22 - h.x), -(52 - h.z)); });
    await gameSeconds(1);
    await shot(`episode-${ep.id}-saplings`);
    // ---- a day after that: the walk with the hedgehog as she comes ----
    await stand(ep.away);
    await g((i) => window.__game.episodes[i].nextDay(), ep.i);
    if (!(await st()).tourDue) fail(`${where}: two days later the walk is not due: ${JSON.stringify(await st())}`);
    const tour0 = await startsOf(ep.lines.tour), answer0 = await startsOf(ep.lines.answer);
    await stand(by(ep.near, 4.5));
    if (!(await gameUntil((i) => window.__game.episodes[i].state().busy, ep.i, REACTS))) errors.push(`episodes: ${mode} ${worldId}: ${where}: the controls were not held for the walk`);
    await said(ep.lines.tour, tour0, 'the walk', 40);
    if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'answer', ep.i, 40))) fail(`${where}: they did not come to the path: ${JSON.stringify(await st())}`);
    await shot(`episode-${ep.id}-tour`);
    await said(ep.lines.answer, answer0, 'the hedgehog', 30);
    if (!(await gameUntil((i) => window.__game.episodes[i].state().phase === 'done', ep.i, 60))) fail(`${where}: they did not go home: ${JSON.stringify(await st())}`);
    const s = await st();
    const marked = await g(([w, id]) => window.__game.save.worlds[w]?.marks?.[id] ?? null, [worldId, ep.id]);
    if (marked?.v !== `${to.id}:toured` || s.mark !== `${to.id}:toured`) errors.push(`episodes: ${mode} ${worldId}: ${where}: the save's mark is ${JSON.stringify(marked)}, "${to.id}:toured" expected`);
    if (await g(() => window.__game.busy)) errors.push(`episodes: ${mode} ${worldId}: ${where}: the controls not given back after the walk`);
    if (JSON.stringify(s.again) !== JSON.stringify([ep.lines.again])) errors.push(`episodes: ${mode} ${worldId}: ${where}: his word of a meeting again is ${JSON.stringify(s.again)}`);
    const order = [ep.lines.hi, ep.lines.path, ep.lines.where, ep.lines.where, ep.lines.saplings, ep.lines.tour, ep.lines.answer];
    if (JSON.stringify(s.said) !== JSON.stringify(order)) errors.push(`episodes: ${mode} ${worldId}: ${where}: the words came ${JSON.stringify(s.said)}, ${JSON.stringify(order)} expected`);
    await quiet();
    console.log(`episode ${ep.id}: by him "${ep.lines.hi}", by the path "${ep.lines.path}", «${ep.helpLabel}» - "${ep.lines.where}"; walked away it went back; again, to "${to.id}", «${ep.cheerLabel}»; a day later the saplings - "${ep.lines.saplings}"; a day after that the walk with the hedgehog, the controls held - "${ep.lines.tour}", "${ep.lines.answer}"; the mark "${marked?.v}"`);
  };
  /**
   * An episode "turn" (step 4e, Pastila's figurine in the Sweet Land, PLAY-62): a thing that grows as she comes to `meet`
   * (in game time) and an action button there (`turnLabel`) that turns it a quarter round, till the half of a picture on
   * its side and the half on the tablet by it make the picture whole. Its resident asks once it has grown (`lines.ask`) and
   * is glad as it is whole (`lines.done`); the mark `values[0]`. Where the halves meet (`look` {x, y, z}) is on the screen,
   * under no button and not under the cat's bubble, and the heroine does not stand before it; the presses are the ones the
   * game asks (`state().need`), no more; the button is off for the rest of the visit. state() -> { due, grown, asked,
   * turning, presses, front, picture, need, matched, mark, shown }. After the reload (step 6b) the mark stands, it grows
   * again and its button is on again (once a visit).
   */
  const turnEpisode = async (ep, where) => {
    const st = () => epState(ep.i);
    const ask0 = await startsOf(ep.lines.ask), done0 = await startsOf(ep.lines.done);
    await stand(ep.meet);
    await g(([f, a]) => { window.__game.cam.yaw = Math.atan2(-(a.x - f.x), -(a.z - f.z)); window.__game.hero.heading = window.__game.cam.yaw + Math.PI; }, [ep.meet, ep.look]);
    if (!(await gameUntil((i) => window.__game.episodes[i].state().grown, ep.i, REACTS))) fail(`${where}: it did not grow at ${JSON.stringify(ep.meet)}: ${JSON.stringify(await st())}`);
    // its resident asks once it has grown, on a calm screen: a card of an achievement meanwhile is closed as a child does
    if (!(await comesClosingCards((i) => window.__game.episodes[i].state().asked, ep.i, 15, where))) errors.push(`episodes: ${mode} ${worldId}: ${where}: nobody asked to turn it: ${JSON.stringify(await st())}`);
    if ((await startsOf(ep.lines.ask)) <= ask0) errors.push(`episodes: ${mode} ${worldId}: ${where}: "${ep.lines.ask}" was not said as it grew`);
    await gameUntil(() => !window.__game.speaking, null, 15);
    await gameSeconds(0.5);
    await shot(`episode-${ep.id}-grown`);
    // its button, with the cards of achievements that come meanwhile closed (a card up stands over the button)
    const turnOn = () => !document.querySelector('#btnAct').classList.contains('hidden') && document.querySelector('#fanfare').classList.contains('hidden');
    if (!(await comesClosingCards(turnOn, null, 15, where))) fail(`${where}: no action button at ${JSON.stringify(ep.meet)} once it has grown; the screen: ${JSON.stringify(await g(SCREEN_NOW))}`);
    const label = await g(() => document.getElementById('btnAct').textContent);
    if (label !== ep.turnLabel) errors.push(`episodes: ${mode} ${worldId}: ${where}: the action button says "${label}", "${ep.turnLabel}" expected`);
    // where the halves meet on the screen; what covers it; whether the heroine stands before it (the first pictures, 2026-12-04)
    const on = await g((m) => {
      const G = window.__game, T3 = G.THREE, cam = G.camera, to = new T3.Vector3(m.x, m.y, m.z), q = to.clone().project(cam);
      const x = (q.x + 1) / 2 * innerWidth, y = (1 - q.y) / 2 * innerHeight, inside = q.z < 1 && x >= 0 && x <= innerWidth && y >= 0 && y <= innerHeight;
      const under = ['btnAct', 'bubble'].filter((id) => { const e = document.getElementById(id); if (!e || e.classList.contains('hidden')) return false; const r = e.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; });
      const from = cam.getWorldPosition(new T3.Vector3()), far = from.distanceTo(to);
      const ray = new T3.Raycaster(from, to.clone().sub(from).normalize(), 0.1, far - 0.15);
      ray.camera = cam;
      const mine = (o) => { for (let p = o; p; p = p.parent) if (p === G.hero.root) return true; return false; };
      const heroine = ray.intersectObjects(G.scene.children, true).some((h) => h.object.isMesh && h.object.visible && mine(h.object));
      return { x: Math.round(x), y: Math.round(y), inside, under, heroine };
    }, ep.look);
    if (!on.inside || on.under.length) errors.push(`episodes: ${mode} ${worldId}: ${where}: where the halves meet is ${on.inside ? `under ${on.under.join(', ')}` : 'off the screen'} (${on.x}, ${on.y})`);
    if (on.heroine) errors.push(`episodes: ${mode} ${worldId}: ${where}: the heroine stands before where the halves meet (${on.x}, ${on.y})`);
    const need = (await st()).need;
    if (!(need >= 1 && need <= 3)) errors.push(`episodes: ${mode} ${worldId}: ${where}: ${need} presses to the picture whole as the visit begins, 1-3 expected`);
    for (let n = 0; n < 4 && !(await st()).matched; n++) {
      await act();
      if (!(await gameUntil(([i, k]) => { const s = window.__game.episodes[i].state(); return s.presses > k && !s.turning; }, [ep.i, n], REACTS))) fail(`${where}: the action button did not turn it: ${JSON.stringify(await st())}`);
      if (!(await st()).matched) { await gameSeconds(0.3); if (!(await button())) fail(`${where}: no action button after a turn that did not make it whole: ${JSON.stringify(await st())}`); }
    }
    const s1 = await st();
    if (!s1.matched || s1.presses !== need || s1.front !== s1.picture) fail(`${where}: not whole after the presses asked: ${JSON.stringify(s1)}, ${need} press(es)`);
    if (!(await gameUntil(([k, n]) => Object.entries(window.__starts ?? {}).filter(([c]) => c.includes(k)).reduce((a, [, m]) => a + m, 0) > n, [ep.lines.done, done0], REACTS))) {
      errors.push(`episodes: ${mode} ${worldId}: ${where}: "${ep.lines.done}" was not said as the picture was whole`);
    }
    const marked = await g(([w, id]) => window.__game.save.worlds[w]?.marks?.[id] ?? null, [worldId, ep.id]);
    if (marked?.v !== ep.values[0]) errors.push(`episodes: ${mode} ${worldId}: ${where}: the save's mark is ${JSON.stringify(marked)}, "${ep.values[0]}" expected`);
    await gameSeconds(1);
    await shot(`episode-${ep.id}-whole`);
    await gameUntil(() => !window.__game.speaking, null, 15);
    const again = await g(() => { const b = document.getElementById('btnAct'); return b && !b.classList.contains('hidden') ? b.textContent : null; });
    if (again === ep.turnLabel) errors.push(`episodes: ${mode} ${worldId}: ${where}: the action button turns it again in the visit`);
    console.log(`episode ${ep.id}: grown at ${ep.meet.x.toFixed(1)}, ${ep.meet.z.toFixed(1)} with "${ep.lines.ask}"; the halves at ${on.x}, ${on.y}, the heroine not before them; «${ep.turnLabel}» ${need} time(s): "${s1.picture}" whole, "${ep.lines.done}", the mark "${marked?.v}"; no button again in the visit`);
  };
  const playEpisodes = async () => {
    // ---- 4e. the world's episodes (PLAY-46 and on, src/game/marks.ts): what she changes in the world and it keeps ----
    // The contract (`__game.episodes`, from a world's debug.more; none - nothing here): a list of episodes, each
    //   { id - the world's mark it leaves (ws.marks), due() - it may come now, meet {x, z} - where she stands for it to come,
    //     card / close - the selectors of its card of a choice (src/ui/choice-card.ts) and of its ✕, choices - the selectors
    //     of its buttons, values - the mark each leaves, state() -> { open, mark, remarkDue },
    //     view? { from {x, z}, at {x, y, z}, size, minPx, name } - a point it is seen from, where it stands, how tall it
    //       is, how tall at least on the screen, and the name its mesh begins with (nothing of the world before it),
    //     change? {x, z} - where the action button stands that opens the card again,
    //     remark? { line, at {x, z} } - after the reload its resident says `line` once as she comes to `at` }.
    // The pass, for each episode due after the chains: she stands at `meet`, the card comes, a real tap on the first
    // choice leaves the first value as the mark; from `view.from` the thing is on the screen at least `minPx` tall; at
    // `change` the action button opens the card again, the second choice leaves the second value; after the reload
    // (step 6b) at `remark.at` the line comes once, and not again when she comes back. An episode "play": at `meet` the
    // action button opens it, real taps put the things of each way (first taking off what is on), each way leaves its
    // value as the mark, the beam level and its line said; ✕ closes it; after the reload it stands level, the last way's.
    // An episode of the kind "seek" (hide-and-seek with Imbir, PLAY-52) has a card of one choice, «Грати»: `home` - where
    // the one who hides stands at home, `signLabel` - the words of the action button while he hides, `lines` { ask, go,
    // here, found }, `found` - how near she finds him (m), `away` - a point out of the place of the game, `holdBlink(on)` -
    // the dim of the next game held at its middle for a picture; state() -> { open, mark, phase, at, imbir (or who), blink, signs,
    // end, asked, declined }. `home: null` - the one who hides is her pet (the owlet of the forest, PLAY-60): its home is
    // by her side; its state() gives `who` (where it is) and `shown` (its figure seen). The pass: the card comes with `ask`; «Грати» - the dim, he stands at `at`, away from home,
    // `go` said; by his home the action button is the sign (his talk off), in the town it gives one (`here`); near him -
    // found (`found` said, the mark), home again; walked away and back - the card again, silently, a game over as she
    // leaves; ✕ - no card again in the visit; after the reload the mark stands and he is home.
    // An episode of the kind "turn" (Pastila's figurine, PLAY-62): `meet` - where its action button stands, `turnLabel`,
    // `lines` { ask, done }, `values` [the mark], `look` - where the two halves meet; state() -> { due, grown, asked,
    // turning, presses, front, picture, need, matched, mark, shown }. The pass: see turnEpisode; after the reload the
    // mark stands, it grows again and its button is on again.
    // An episode of the kind "flight" (Gromykhalo's first flight, 2026-12-07): `meet` - by him, `helpLabel`, `cheerLabel`,
    // `lines` { ask, pick, edge, go, done }, `edge` - where she stands with him, `home` - his place after it, `away`,
    // `values` [the mark]; state() -> { due, phase, picked, mark, said, busy, dragon, clouds }. The pass: see
    // flightEpisode; after the reload the mark stands, he is at `home`, none is due.
    // An episode of the kind "postcard" (Chirika's own letter, 2026-12-07): `meet` - before her, `helpLabel`, `lines`
    // { ask, pick, signs, map, mine, open, again }, `away`, `values` [the pictures]; state() -> { due, phase, picked, mark,
    // said, busy, bag, corner, glowing }. The pass: see postcardEpisode; after the reload the mark, the corner, none due.
    // An episode of the kind "voyage" (Pantsyr's voyage at the porthole, 2026-12-07): `meet` - behind him, `inviteLabel`,
    // `lines`, `away` (the hold's door), `seat`, `values` [the acts]; state() as voyageEpisode says. The pass: see
    // voyageEpisode; after the reload the mark, the seaweed on the ring in the hold, none due.
    let episodes = await g(() => (window.__game.episodes ?? []).map((e, i) => ({ i, id: e.id, kind: e.kind ?? 'card', due: e.due(), meet: e.meet, card: e.card,
      close: e.close, choices: e.choices, values: e.values, view: e.view ?? null, change: e.change ?? null, remark: e.remark ?? null,
      ways: e.ways ?? null, lines: e.lines ?? null, look: e.look ?? null, order: e.order ?? null, value: e.value ?? null, home: e.home ?? null, signLabel: e.signLabel ?? null, found: e.found ?? null, away: e.away ?? null,
      lag: e.lag ?? null, talk: e.talk ?? null, pearl: e.pearl ?? null, talkLabel: e.talkLabel ?? null, hide: e.hide ?? null, peek: e.peek ?? null, rounds: e.rounds ?? null, places: e.places ?? null, showLabel: e.showLabel ?? null, after: e.after ?? null, turnLabel: e.turnLabel ?? null,
      helpLabel: e.helpLabel ?? null, cheerLabel: e.cheerLabel ?? null, edge: e.edge ?? null, lookLabel: e.lookLabel ?? null, doneLabel: e.doneLabel ?? null, pair: e.pair ?? null, beauty: e.beauty ?? null, inviteLabel: e.inviteLabel ?? null, lessonLabel: e.lessonLabel ?? null, seat: e.seat ?? null, near: e.near ?? null,
      start: e.start ?? null, end: e.end ?? null, deck: e.deck ?? null, press: e.press ?? null, reach: e.reach ?? null, line: e.line ?? null, windowTo: e.windowTo ?? null, dir: e.dir ?? null, backLabel: e.backLabel ?? null })));
    // E2E_WORLD_EPISODES=<id>,<id>: one pass of a world's episodes split in passes (tools/worlds.mjs EPISODES_PASSES):
    // only these are played; one with a card left out is settled as if picked (its first value kept in the save, as the
    // pass of its own would leave it), so that its card neither comes in the way nor holds another episode that waits
    // for it (Imbir's hide-and-seek waits for the question of his sign)
    const wanted = (o.episodes ?? process.env.E2E_WORLD_EPISODES ?? '').split(',').map((x) => x.trim()).filter(Boolean);
    if (wanted.length) {
      const unknown = wanted.filter((id) => !episodes.some((e) => e.id === id));
      if (unknown.length) fail(`E2E_WORLD_EPISODES names no episode of the world: ${unknown.join(', ')} (it has ${episodes.map((e) => e.id).join(', ')})`);
      for (const e of episodes.filter((x) => !wanted.includes(x.id) && x.kind === 'card' && x.values?.length)) {
        await g(([w, id, v]) => { const ws = window.__game.save.worlds[w]; ws.marks = { ...(ws.marks ?? {}), [id]: { v, day: '2026-01-01' } }; }, [worldId, e.id, e.values[0]]);
      }
      episodes = episodes.filter((e) => wanted.includes(e.id));
      console.log(`episodes of this pass: ${episodes.map((e) => e.id).join(', ')} (E2E_WORLD_EPISODES)`);
    }
    // a calm screen before each episode (cards closed on the way); when it does not come in 30 s of game time the pass
    // goes on, but says what held it - the next red of a slow runner names its cause itself (the lead, 2026-12-04)
    const calmBefore = async (where) => {
      if (await comesClosingCards(() => !window.__game.busy && !window.__game.speaking && !window.__game.paused, null, 30, where)) return;
      console.log(`episodes: ${mode} ${worldId}: ${where}: no calm screen before it in 30 s of game time - what held it: ${JSON.stringify(await g(SCREEN_NOW))}`);
    };
    for (const ep of episodes) {
      const where = `episode "${ep.id}"`;
      if (!ep.due) { errors.push(`episodes: ${mode} ${worldId}: ${where} is not due after every chain is done`); continue; }
      if (ep.kind === 'dance') { await calmBefore(where); await playDance(ep, where); continue; }
      if (ep.kind === 'seek') { await calmBefore(where); await seekEpisode(ep, where); continue; }
      if (ep.kind === 'show') { await calmBefore(where); await showEpisode(ep, where); continue; }
      if (ep.kind === 'turn') { await calmBefore(where); await turnEpisode(ep, where); continue; }
      if (ep.kind === 'flight') { await calmBefore(where); await flightEpisode(ep, where); continue; }
      if (ep.kind === 'postcard') { await calmBefore(where); await postcardEpisode(ep, where); continue; }
      if (ep.kind === 'fence') { await calmBefore(where); await fenceEpisode(ep, where); continue; }
      if (ep.kind === 'leap') { await calmBefore(where); await leapEpisode(ep, where); continue; }
      if (ep.kind === 'dolphin') { await calmBefore(where); await dolphinEpisode(ep, where); continue; }
      if (ep.kind === 'jelly') { await calmBefore(where); await jellyEpisode(ep, where); continue; }
      if (ep.kind === 'voyage') { await calmBefore(where); await voyageEpisode(ep, where); continue; }
      if (ep.kind === 'school') { await calmBefore(where); await schoolEpisode(ep, where); continue; }
      if (ep.kind === 'sprouts') { await calmBefore(where); await sproutsEpisode(ep, where); continue; }
      await calmBefore(where);
      await stand(ep.meet);
      if (!(await comesClosingCards((i) => window.__game.episodes[i].state().open, ep.i, 15, where))) fail(`${where}: its card did not come at ${JSON.stringify(ep.meet)}: ${JSON.stringify(await epState(ep.i))}; the screen: ${JSON.stringify(await g(SCREEN_NOW))}`);
      await gameSeconds(1); await shot(`episode-${ep.id}-card`);
      await tapOn(ep.choices[0]).catch((e) => fail(`${where}: its first choice cannot be pressed: ${why(e)}`));
      if (!(await gameUntil(([i, v]) => window.__game.episodes[i].state().mark === v && !window.__game.episodes[i].state().open, [ep.i, ep.values[0]], 5))) fail(`${where}: the first choice did not leave "${ep.values[0]}": ${JSON.stringify(await epState(ep.i))}`);
      const marked = await g(([w, id]) => window.__game.save.worlds[w]?.marks?.[id] ?? null, [worldId, ep.id]);
      if (marked?.v !== ep.values[0]) errors.push(`episodes: ${mode} ${worldId}: ${where}: the save's mark is ${JSON.stringify(marked)}`);
      let tall = null;
      if (ep.view) {
        await stand(ep.view.from);
        await g(([f, a]) => { window.__game.cam.yaw = Math.atan2(-(a.x - f.x), -(a.z - f.z)); }, [ep.view.from, ep.view.at]);
        await gameSeconds(2);
        tall = await g((v) => {
          const V = window.__game.THREE.Vector3, cam = window.__game.camera, px = (y) => new V(v.at.x, y, v.at.z).project(cam);
          const lo = px(v.at.y - v.size / 2), hi = px(v.at.y + v.size / 2), on = (p) => p.z < 1 && Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1;
          // nothing of the world before it: the first solid thing a ray from the camera to its middle meets is it
          const T3 = window.__game.THREE, from = cam.getWorldPosition(new V()), to = new V(v.at.x, v.at.y, v.at.z);
          const ray = new T3.Raycaster(from, to.clone().sub(from).normalize(), 0.1, from.distanceTo(to) + 1);
          ray.camera = cam;                               // the sprites of the world are met by the ray as the camera sees them
          const hit = ray.intersectObjects(window.__game.scene.children, true)
            .find((h) => h.object.isMesh && h.object.visible && !(h.object.material?.transparent && (h.object.material.opacity ?? 1) < 0.6));
          let first = hit?.object ?? null, name = '';
          while (first && !name) { name = first.name ?? ''; first = first.parent; }
          return { on: on(lo) && on(hi), px: Math.round(Math.abs(hi.y - lo.y) * innerHeight / 2), first: name || (hit ? hit.object.type : 'nothing') };
        }, ep.view);
        await shot(`episode-${ep.id}-view`);
        if (!tall.on || tall.px < ep.view.minPx) errors.push(`episodes: ${mode} ${worldId}: ${where}: from ${JSON.stringify(ep.view.from)} it is ${tall.on ? `${tall.px} px tall, under ${ep.view.minPx}` : 'off the screen'}`);
        if (ep.view.name && !tall.first.startsWith(ep.view.name)) errors.push(`episodes: ${mode} ${worldId}: ${where}: from ${JSON.stringify(ep.view.from)} "${tall.first}" stands before it`);
      }
      if (ep.change) {
        await stand(ep.change);
        if (!(await gameUntil(() => !document.querySelector('#btnAct').classList.contains('hidden'), null, REACTS))) fail(`${where}: no action button at ${JSON.stringify(ep.change)}`);
        await act();
        if (!(await gameUntil((i) => window.__game.episodes[i].state().open, ep.i, REACTS))) fail(`${where}: the action button did not open its card again`);
        await tapOn(ep.choices[1]).catch((e) => fail(`${where}: its second choice cannot be pressed: ${why(e)}`));
        if (!(await gameUntil(([i, v]) => window.__game.episodes[i].state().mark === v, [ep.i, ep.values[1]], 5))) fail(`${where}: the second choice did not leave "${ep.values[1]}"`);
      }
      console.log(`episode ${ep.id}: its card at ${ep.meet.x.toFixed(1)}, ${ep.meet.z.toFixed(1)}, "${ep.values[0]}" picked by a tap - in the save${tall ? `, seen ${tall.px} px tall from the path, nothing before it` : ''}${ep.change ? `; changed to "${ep.values[1]}" by the action button` : ''}`);
    }

    return episodes;
  };
  /** Step 6b, after a reload onto the start screen: the episodes still stand, their resident remarks each once. */
  const episodesAfterReload = async (episodes) => {
    // ---- 6b. the episodes after the reload: what she picked still stands, and its resident remarks it once ----
    // played from "play" (the reload above stands on the start screen), then the page is loaded again onto the start
    // screen, where the steps after this one begin
    const remarks = episodes.filter((e) => e.due && e.remark), dances = episodes.filter((e) => e.due && e.kind === 'dance');
    const seeks = episodes.filter((e) => e.due && e.kind === 'seek');
    const showsDue = episodes.filter((e) => e.due && e.kind === 'show'), turns = episodes.filter((e) => e.due && e.kind === 'turn'), flights = episodes.filter((e) => e.due && e.kind === 'flight'), posts = episodes.filter((e) => e.due && e.kind === 'postcard'), fences = episodes.filter((e) => e.due && e.kind === 'fence');
    const sproutsDue = episodes.filter((e) => e.due && e.kind === 'sprouts');
    const voyages = episodes.filter((e) => e.due && e.kind === 'voyage');
    if (remarks.length || dances.length || seeks.length || showsDue.length || turns.length || flights.length || posts.length || fences.length || voyages.length || sproutsDue.length) {
      await page.click('#play');
      await gameUntil(() => window.__game.started?.() !== false && document.querySelector('#start')?.classList.contains('hidden'), null, OPENS);
      // the stop point of "play" brings the achievements earned and not shown yet: their cards closed as a child does
      for (let n = 0; n < 12 && (await visible('#fanfare')); n++) { await closeCard('the episodes after the reload', async () => {}); await gameSeconds(0.5); }
    }
    for (const ep of remarks) {
      const where = `episode "${ep.id}"`, want = ep.values[ep.change ? 1 : 0];
      const st = await epState(ep.i);
      if (st.mark !== want || !st.remarkDue) { errors.push(`episodes: ${mode} ${worldId}: ${where} after the reload: ${JSON.stringify(st)}, "${want}" to be remarked expected`); continue; }
      const n0 = await g((k) => Object.entries(window.__starts ?? {}).filter(([c]) => c.includes(k)).reduce((a, [, n]) => a + n, 0), ep.remark.line);
      await gameUntil(() => !window.__game.busy && !window.__game.speaking, null, 30);
      await stand(ep.remark.at);
      // the line comes on a calm screen: a card of an achievement that comes meanwhile is closed as a child closes it
      let said = false;
      for (let t = 0; t < 60 && !said; t++) {
        if (await visible('#fanfare')) await closeCard(`${where} after the reload`, async () => {});
        said = await g((k) => window.__game.line === k, ep.remark.line);
        if (!said) await gameSeconds(0.5);
      }
      if (!said) fail(`${where}: "${ep.remark.line}" was not said at ${JSON.stringify(ep.remark.at)} after the reload (in 30 s of game time)`);
      await gameUntil(() => !window.__game.speaking, null, 15);
      await stand({ x: ep.remark.at.x + 12, z: ep.remark.at.z }); await stand(ep.remark.at); await gameSeconds(3);
      const n1 = await g((k) => Object.entries(window.__starts ?? {}).filter(([c]) => c.includes(k)).reduce((a, [, n]) => a + n, 0), ep.remark.line);
      if (n1 !== n0 + 1) errors.push(`episodes: ${mode} ${worldId}: ${where}: "${ep.remark.line}" started ${n1 - n0} times, once expected`);
      if ((await epState(ep.i)).remarkDue) errors.push(`episodes: ${mode} ${worldId}: ${where}: still to be remarked after the remark`);
      console.log(`episode ${ep.id} after the reload: "${want}" stands, "${ep.remark.line}" said once`);
    }
    for (const ep of seeks) {
      // the game she played is kept, the one who hid is home
      const s = await epState(ep.i), marked = await g(([w, id]) => window.__game.save.worlds[w]?.marks?.[id] ?? null, [worldId, ep.id]);
      if (s.mark !== ep.values[0] || marked?.v !== ep.values[0] || !(await homeAgain(ep, 10))) {
        errors.push(`episodes: ${mode} ${worldId}: episode "${ep.id}" after the reload: ${JSON.stringify(s)}, the mark ${JSON.stringify(marked)}; "${ep.values[0]}" and home expected`);
      } else console.log(`episode ${ep.id} after the reload: "${ep.values[0]}" kept, ${ep.home ? "he is home" : "it is by her side"}`);
    }
    for (const ep of turns) {
      // the picture made whole is kept; a new visit: it grows again and turns again. On a slow runner the cards of the
      // achievements of "play" come some seconds after it and stand over the button: closed as a child does (probe
      // 47389019735: a card of first_shard, the button not seen in 3 s)
      await gameUntil(() => !window.__game.busy && !window.__game.speaking, null, 30);
      await stand(ep.meet);
      const where = `episode "${ep.id}" after the reload`;
      const grown = await gameUntil((i) => window.__game.episodes[i].state().grown, ep.i, REACTS);
      const on = await comesClosingCards((t) => { const b = document.getElementById('btnAct'); return !b.classList.contains('hidden') && b.textContent === t && document.querySelector('#fanfare').classList.contains('hidden'); }, ep.turnLabel, 15, where);
      const s = await epState(ep.i);
      const marked = await g(([w, id]) => window.__game.save.worlds[w]?.marks?.[id] ?? null, [worldId, ep.id]);
      const label = on ? ep.turnLabel : await g(() => { const b = document.getElementById('btnAct'); return b.classList.contains('hidden') ? null : b.textContent; });
      if (marked?.v !== ep.values[0] || s.mark !== ep.values[0] || !grown || s.matched || label !== ep.turnLabel) {
        errors.push(`episodes: ${mode} ${worldId}: ${where}: ${JSON.stringify(s)}, the mark ${JSON.stringify(marked)}, the button "${label}"; "${ep.values[0]}" kept, grown again and «${ep.turnLabel}» expected; the screen: ${JSON.stringify(await g(SCREEN_NOW))}`);
      } else console.log(`episode ${ep.id} after the reload: "${ep.values[0]}" kept; it grew again, «${ep.turnLabel}» on again for the visit`);
    }
    for (const ep of dances) await danceAtTheTree(ep, `episode "${ep.id}"`);
    for (const ep of flights) {
      // he has flown: the mark, and he lives at his new home by the edge, nothing due
      const s = await epState(ep.i);
      if (s.mark !== ep.values[0] || s.due || Math.hypot(s.dragon.x - ep.home.x, s.dragon.z - ep.home.z) > 0.3) {
        errors.push(`episodes: ${mode} ${worldId}: episode "${ep.id}" after the reload: ${JSON.stringify(s)}; "${ep.values[0]}", not due and him at ${JSON.stringify(ep.home)} expected`);
      } else console.log(`episode ${ep.id} after the reload: "${ep.values[0]}" kept, he at his new home by the edge, not due`);
    }
    for (const ep of fences) {
      const s = await epState(ep.i);
      if (s.mark !== '1,4' || JSON.stringify(s.windows) !== '[1,4]' || s.due) errors.push(`episodes: ${mode} ${worldId}: episode "${ep.id}" after the reload: ${JSON.stringify(s)}; the windows 1 and 4, not due expected`);
      else console.log(`episode ${ep.id} after the reload: the windows "1,4" kept, not due`);
    }
    for (const ep of sproutsDue) {
      // the little forest stays: the mark of the walk kept, nothing due
      const s = await epState(ep.i);
      if (!/^[a-z]+:toured$/.test(s.mark ?? '') || s.tourDue) errors.push(`episodes: ${mode} ${worldId}: episode "${ep.id}" after the reload: ${JSON.stringify(s)}; "<place>:toured" and nothing due expected`);
      else console.log(`episode ${ep.id} after the reload: "${s.mark}" kept, nothing due`);
    }
    for (const ep of posts) {
      // the postcard is hers: the mark, the corner in her bag, nothing due
      const s = await epState(ep.i);
      if (s.mark !== 'heart' || !s.corner || s.due) errors.push(`episodes: ${mode} ${worldId}: episode "${ep.id}" after the reload: ${JSON.stringify(s)}; "heart", the corner and not due expected`);
      else console.log(`episode ${ep.id} after the reload: "heart" kept, the corner in her bag, not due`);
    }
    for (const ep of voyages) {
      // the voyage is played: the mark, and in the hold the seaweed on the porthole's ring, nothing due
      await stand(ep.seat);
      const ok = await gameUntil((i) => { const s = window.__game.episodes[i].state(); return s.inside && s.weed && s.weedOnRing; }, ep.i, REACTS);
      const s = await epState(ep.i);
      if (s.mark !== 'light,bubbles' || !ok || s.due) errors.push(`episodes: ${mode} ${worldId}: episode "${ep.id}" after the reload: ${JSON.stringify(s)}; "light,bubbles", the seaweed on the ring and not due expected`);
      else console.log(`episode ${ep.id} after the reload: "light,bubbles" kept, the seaweed on the porthole's ring, not due`);
      await stand(ep.meet);
    }
    for (const ep of showsDue) {
      // what she showed is kept: the mark, and by its place what it changed (the sail spread)
      await stand(ep.meet);
      const s = await epState(ep.i);
      if (s.mark !== ep.values[0] || !(await gameUntil((i) => window.__game.episodes[i].state().sail, ep.i, REACTS))) {
        errors.push(`episodes: ${mode} ${worldId}: episode "${ep.id}" after the reload: ${JSON.stringify(await epState(ep.i))}; "${ep.values[0]}" and the sail expected`);
      } else console.log(`episode ${ep.id} after the reload: "${ep.values[0]}" kept, the sail spread`);
    }
    if (remarks.length || dances.length || seeks.length || showsDue.length || turns.length || flights.length || posts.length || fences.length || sproutsDue.length) { await page.reload(); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */ await shows('after the episodes'); }
  };

  // ---- 5c. the seasons of a world that says what to check of them (WORLD-31: `__game.seasonChecks`, by season, and
  // `__game.winterCheck` - the winter's alone): the season pinned, the world entered again through the hub - its look (the
  // winter: snow on it), its cat's word, the resident's request (`task`, a wrong move, then solved: the stars and the
  // sticker), and again: what was made stands in the pack; the draw calls at its points within the budget; the summer
  // pinned back. A check: { key, resident, task, spots: [{ name, where, x, z, budget?, look? }], snowless?, mesh?
  // (seasonEntryProblems), word? - false: the cat has no word of this season (the summer is the world's usual look), cards? - `shown` of the task is the card of each thing to tap, in the order of `targets`: no
  // card stands before another, and the task is played by taps on them instead of the cheat; first? - a request in two
  // talks (the forest's nuts by the prints): { state(): { searching, counted }, cheat() } - the first talk lays a search,
  // played through cheat(), its question on the panel answered by __game.cheat(), levels? - a request played in the world
  // up to a level and on the card above it (the forest's snowdrops): { skill, world, card } - the request in the world on
  // the level `world`, then, its sticker taken back, once more on `card`: a question on the panel, __game.cheat() } ----
  // (the debug door is made anew with each entry into a world: the check is looked up on every call)
  /** Plays every season the world declares a check of; returns them. */
  const playSeasons = async () => {
    const declared = skipLate ? [] : await g((all) => {
      window.__seasonCheck = (s) => window.__game.seasonChecks?.[s] ?? (s === 'winter' ? window.__game.winterCheck : undefined);
      return all.filter((s) => window.__seasonCheck(s));
    }, (process.env.E2E_WORLD_SEASON_SET || CHECKED_SEASONS.join()).split(','));
    for (const season of declared) {
      const check = await g((s) => window.__seasonCheck(s), season);
      // the pictures: the winter keeps the names it had (season-winter, season-task, season-kept)
      const pictures = season === 'winter' ? 'season' : `season-${season}`;
      const enter = async () => {
        for (const w of ['hub', worldId]) {
          if ((await g((w) => window.__game.travel(w), w)) !== true) fail(`${season}: the change of world to "${w}" was refused`);
          if (!(await gameUntil(() => { const x = window.__game; if (x.story?.active) x.story.skip?.(); if (x.flyoverPlayer?.active) x.flyoverPlayer.skip(); return !x.busy && !x.story?.active && !x.flyoverPlayer?.active; }, null, 60))) fail(`${season}: in "${w}" the game holds the controls after the change of world`);
          // the hub may meet Pip here (the save of the world done has not): left mid-meeting his lines are turned away
          if (w === 'hub' && !(await comesClosingCards(hubSettled, null, 120, `${season}, the hub`))) fail(`${season}: the hub did not settle in 120 s of game time: ${JSON.stringify(await g(hubNow))}, ${JSON.stringify(await g(SCREEN_NOW))}`);
          await gameSeconds(1);
        }
      };
      const rest = async (what) => {
        if (!(await comesClosingCards(() => !window.__game.busy && !window.__game.inTask && !window.__game.speaking && !window.__game.worldTask?.state, null, 90, `${season}, ${what}`))) fail(`${season}: ${what}: the game did not come to rest: ${JSON.stringify(await g(SCREEN_NOW))}`);
      };
      const info = () => g(() => ({ calls: window.__game.renderer.info.render.calls, triangles: window.__game.renderer.info.render.triangles }));
      const seen = [];
      const budget = async (where) => {
        const r = await info();
        seen.push(`${where} ${r.calls} calls / ${Math.round(r.triangles / 1000)}k`);
        if (r.calls > 140 || r.triangles > 650000) errors.push(`${season}: ${mode} ${worldId}: ${where}: ${r.calls} draw calls, ${r.triangles} triangles, at most 140 and 650000`);
      };
      const noPack = await bringSeasonPack(() => g(async () => {
        const P = window.__game.seasonPack;
        if (!P) return { state: 'no __game.seasonPack', before: 'no __game.seasonPack', ms: 0 };
        const t = performance.now(), before = P.state(), state = await P.ensure();
        return { state, why: P.why(), before, ms: performance.now() - t };
      }), () => gameSeconds(2), (line) => console.log(`${season}: ${line}`));
      if (noPack) fail(`${season}: the pack of the seasons is not here: ${noPack}`);
      const vertices = () => g((name) => window.__game.scene.getObjectByName(name)?.geometry.attributes.position.count ?? 0, `${season}-pack`);
      const lay = async () => ({ pack: await vertices(), mesh: await g((n) => !!n && !!window.__game.scene.getObjectByName(n), check.mesh) });
      const cards = () => g(() => {
        const G = window.__game, V = G.THREE.Vector3, r = G.renderer.domElement.getBoundingClientRect();
        const cam = G.camera, side = new V(1, 0, 0).applyQuaternion(cam.quaternion);
        const px = (p) => { const q = p.clone().project(cam); return [r.left + ((q.x + 1) / 2) * r.width, r.top + ((1 - q.y) / 2) * r.height]; };
        const targets = G.worldTask.targets()?.all ?? [];
        return (G.worldTask.shown() ?? []).map((d, i) => {
          const at = new V(...d.pos), [x, y] = px(at), [ex, ey] = px(at.clone().addScaledVector(side, d.r));
          return { x, y, r: Math.hypot(ex - x, ey - y), right: targets[i]?.right === true };
        });
      });
      // the stars before the request: read by her, just before the first talk - a find she picks up on the way (the spots
      // and the walk to the resident cross the world's finds: the sky's windmill island, 2026-12-12) is no star of it
      let stars0 = 0;
      await g((s) => window.__game.season.set(s), season);
      try {
        await enter();
        const s = await g(() => ({ ...window.__game.season.state, uSnow: window.__game.season.uSnow }));
        const plain = await lay();
        for (const p of seasonEntryProblems(season, check, { ...s, ...plain })) fail(`${season}: ${p}`);
        if (awaitsSeasonWord(check) && !(await gameUntil((k) => window.__game.save.year?.said?.[k] === true, check.key, 40))) fail(`${season}: the cat\'s word of the season was not said in 40 s of game time`);
        await rest('the cat\'s word');
        await gameSeconds(1.5); await shot(`season-${season}`); await budget('at the entry');
        for (const at of check.spots) {
          // the camera glides after her: the picture only once it is there (in a room it sees a few metres, the way is blank)
          await stand(at); await gameSeconds(1.5); await shot(at.name); if (at.budget !== false) await budget(at.where);
        }
        // the way to the resident: before them, then their ask
        const beside = async (dx, dz) => stand(await g(([id, x, z]) => { const f = window.__game.npcs.find((n) => n.def.id === id); return { x: f.pos.x + x, z: f.pos.z + z }; }, [check.resident, dx, dz]));
        await beside(2, 2);
        stars0 = await g(() => window.__game.save.stars);
        if (check.first) {
          // the first talk: the search begins, nothing given yet; every place of it found as she would, by standing at it
          await g((id) => window.__game.talk(id), check.resident);
          if (!(await gameUntil((s) => window.__seasonCheck(s).first.state().searching === true, season, 60))) fail(`${season}: the first talk to ${check.resident} began no search: ${JSON.stringify(await g(SCREEN_NOW))}`);
          await rest('the search begun');
          await gameSeconds(1.5); await shot(`${pictures}-first`);
          if (!(await gameUntil((s) => { if (window.__game.inTask) return true; window.__seasonCheck(s).first.cheat(); return false; }, season, 90))) fail(`${season}: the search done, no question on the panel: ${JSON.stringify(await g((s) => window.__seasonCheck(s).first.state(), season))}`);
          const how = await g(() => window.__game.cheat());
          if (how !== 'panel') fail(`${season}: __game.cheat() did "${how}" on the question of the search, not the panel`);
          if (!(await gameUntil((s) => { const x = window.__seasonCheck(s).first.state(); return x.counted && !x.searching; }, season, 30))) fail(`${season}: the question answered, the search not over: ${JSON.stringify(await g((s) => window.__seasonCheck(s).first.state(), season))}`);
          await rest('the first talk done');
          const mid = await g((k) => ({ stars: window.__game.save.stars, sticker: window.__game.save.year?.stickers?.[k] ?? null }), check.key);
          if (mid.sticker || mid.stars !== stars0) fail(`${season}: the first talk already gave the request: ${JSON.stringify(mid)} (${stars0} stars before)`);
          await beside(2, 2);
        }
        const pin = (level) => g(([k, d]) => { const f = window.__game.save.fixed; const was = f[k]; f[k] = d; return was; }, [check.levels?.skill, level]);
        const unpinned = check.levels ? await pin(check.levels.world) : undefined;
        await g((id) => window.__game.talk(id), check.resident);
        if (!(await gameUntil((k) => window.__game.worldTask?.state?.kind === k, check.task, 60))) fail(`${season}: talking to ${check.resident} opened no task "${check.task}": ${JSON.stringify(await g(SCREEN_NOW))}`);
        await gameUntil(() => window.__game.worldTask.state?.phase === 'input', null, 30);
        await gameSeconds(2); await shot(`${pictures}-task`); await budget('the task');
        for (const b of blockerProblems(await g(() => window.__game.worldTask.blockers?.() ?? null))) errors.push(`${season}: ${mode} ${worldId}: the task not seen whole: ${b}`);
        if (!(await g(() => window.__game.worldTask.wrong()))) fail(`${season}: the door made no wrong move`);
        if (!(await gameUntil(() => window.__game.worldTask.state?.wrongs === 1 && window.__game.worldTask.state?.phase === 'input', null, 30))) fail(`${season}: a wrong move was not counted: ${JSON.stringify(await g(() => window.__game.worldTask.state))}`);
        if (check.cards) {
          const first = await cards();
          if (first.length < 2) fail(`${season}: the task shows ${first.length} card(s)`);
          first.forEach((a, i) => first.forEach((b, j) => {
            if (j > i && Math.hypot(a.x - b.x, a.y - b.y) <= a.r + b.r) errors.push(`${season}: ${mode} ${worldId}: the cards ${i} and ${j} of the task stand one before another`);
          }));
          for (let n = first.length; n > 0; n--) {
            await gameUntil(() => window.__game.worldTask.state?.phase === 'input', null, 30);
            const moves = await g(() => window.__game.worldTask.state?.moves);
            const at = (await cards()).find((d) => d.right);
            if (!at) fail(`${season}: the task shows no right card`);
            await page.mouse.click(at.x, at.y);
            if (!(await gameUntil((m) => !window.__game.worldTask.state || window.__game.worldTask.state.moves === m + 1, moves, 15))) fail(`${season}: a tap on the right card (${Math.round(at.x)}, ${Math.round(at.y)}) was not taken: ${JSON.stringify(await g(() => window.__game.worldTask.state))}`);
          }
        } else {
          const how = await g(() => window.__game.cheat());
          if (how !== 'world task') fail(`${season}: __game.cheat() did "${how}", not the task in the world`);
        }
        await rest('the request done');
        const won = await g((k) => ({ stars: window.__game.save.stars, mem: window.__game.save.year?.stickers?.[k] ?? null, stored: JSON.parse(localStorage.getItem('amw-save') || '{}').year?.stickers?.[k] ?? null }), check.key);
        if (won.stars - stars0 !== 3 || won.mem !== true || won.stored !== true) fail(`${season}: the request gave ${won.stars - stars0} stars, the sticker ${JSON.stringify(won)}: 3 stars, kept, expected`);
        await enter();
        const made = await lay();
        for (const p of seasonMadeProblems(check, plain, made)) fail(`${season}: ${p}`);
        // where what was made is seen: the check's own place and what the camera looks at, else by the resident
        if (check.kept) {
          await stand(check.kept);
          await g(([f, a]) => { window.__game.cam.yaw = Math.atan2(-(a.x - f.x), -(a.z - f.z)); }, [check.kept, check.kept.look]);
        } else await beside(2.5, 6);
        await gameSeconds(1.5); await shot(`${pictures}-kept`); await budget('by the resident');
        if (check.levels) {
          // the same request above its world's levels: the card on the panel, the sticker given again
          await pin(check.levels.card);
          await g((k) => { delete window.__game.save.year.stickers[k]; }, check.key);
          await beside(2, 2);
          await g((id) => window.__game.talk(id), check.resident);
          if (!(await gameUntil(() => window.__game.inTask && !window.__game.worldTask?.state, null, 60))) fail(`${season}: on level ${check.levels.card} talking to ${check.resident} opened no card: ${JSON.stringify(await g(SCREEN_NOW))}`);
          await gameSeconds(1.5); await shot(`${pictures}-card`);
          const how = await g(() => window.__game.cheat());
          if (how !== 'panel') fail(`${season}: __game.cheat() did "${how}" on the card of level ${check.levels.card}, not the panel`);
          await rest('the card done');
          if (!(await g((k) => window.__game.save.year?.stickers?.[k] === true, check.key))) fail(`${season}: the card of level ${check.levels.card} solved gave no sticker`);
          await g(([k, d]) => { const f = window.__game.save.fixed; if (d === undefined) delete f[k]; else f[k] = d; }, [check.levels.skill, unpinned]);
        }
        lateRan.push(`season:${season}`);
        console.log(`${season}: ${mode} ${worldId}: ${s.snow} materials under snow, the request done (+3 stars, kept), ${check.mesh ? `"${check.mesh}" there after` : `in the pack after (${plain.pack} -> ${made.pack} vertices)`}; ${seen.join(', ')}`);
      } finally {
        await g(() => window.__game.season.set(null)).catch(() => {});
      }
      await enter();
    }
    return declared;
  };

  // ---- 1. the start screen ----
  await shows('the start screen');
  const online = await g(() => navigator.onLine);
  await shot('00-start'); await checkLinks('start screen');

  // ---- 2. the description, before "play" ----
  const first = await seen();
  {
    const wrong = descriptionProblems(first);
    if (wrong.length) fail(`its description cannot be played: ${wrong.join('; ')}`);
    console.log(planLine(worldId, first.items, `${asked.label} (E2E_WORLD_NEED)`));
    const early = fromDone ? [] : first.items.filter((i) => i.done || i.active).map((i) => i.id);
    if (early.length) errors.push(`description: ${mode} ${worldId}: in a world not entered yet these items are already done or on: ${early.join(', ')}`);
    for (const p of marksProblems(first.items, (await stored()).worlds?.[worldId] ?? null)) errors.push(`description: ${mode} ${worldId}: before "play": ${p}`);
  }

  // ---- 3. "play" ----
  // The service worker of the built game takes the page some seconds after the first load; a clip of a lazy bank asked
  // for before that is not kept. The worker is registered on the "load" event of
  // the window: no registration a few seconds later means there will be none (the development server).
  {
    const worker = await page.waitForFunction(async () => (!navigator.serviceWorker ? 'none' : (await navigator.serviceWorker.getRegistration()) ? 'registered' : false), null, { timeout: T(5000) }) /* clock: page-load */
      .then((r) => r.jsonValue(), () => 'none');
    if (worker === 'registered') {
      await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: T(120000) }).catch(() => fail('the service worker is registered, but did not take the page')); /* clock: page-load */
    }
    console.log(`service worker: ${worker === 'registered' ? 'it has taken the page' : 'none on this page'}`);
  }
  await page.click('#play');
  await passPrologue(page, T);
  if (level) await g((d) => { for (const k of Object.keys(window.__game.save.fixed)) window.__game.save.fixed[k] = d; }, Number(level));
  // a world done (the episodes, the late steps or the seasons only) has no item left to come on: the game started is enough
  if (fromDone) {
    if (!(await gameUntil(() => window.__game.started?.() !== false && document.querySelector('#start')?.classList.contains('hidden'), null, OPENS))) fail(`the game did not start in ${OPENS} s of game time after "play"`);
  } else if (!(await gameUntil(() => !document.querySelector('#bubble').classList.contains('hidden') || (window.__game.items ?? []).some((i) => i.active), null, OPENS))) {
    fail(`no line and no item of the description in ${OPENS} s of game time after "play"`);
  }
  // "play" stores the save: the world played has its part in it - the proof that ?world= picked this world
  { const wrong = startProblems(await stored(), worldId, kept, starsGiven); if (wrong.length) fail(wrong.join('; ')); }
  // the stars never go down, and a star won is stored in the same frame (as in the first world)
  await g(WATCH_STARS);
  let starDrops = 0, starUnsaved = 0;
  const starsKept = async (where) => {
    const w = await g(() => ({ drops: window.__stars.drops, unsaved: window.__stars.unsaved, frames: window.__stars.frames }));
    for (const d of w.drops.slice(starDrops)) errors.push(`stars: ${mode}: the number of stars went down ${where}: ${d}`);
    for (const d of w.unsaved.slice(starUnsaved)) errors.push(`stars: ${mode}: stars won ${where} were not stored at once: ${d}`);
    starDrops = w.drops.length; starUnsaved = w.unsaved.length;
    return w.frames;
  };

  // ---- the episodes only (the part "episodes"): steps 4e and 6b, the voice, and the report ----
  if (episodesOnly) {
    // the stop point of "play" brings the achievements of a world done: their cards closed as a child does
    for (let n = 0; n < 12 && (await visible('#fanfare')); n++) { await closeCard('the stop point of "play"', async () => {}); await gameSeconds(0.5); }
    const items = await itemsNow();
    const undone = (items ?? []).filter((i) => !i.done && !OPTIONAL_KINDS.includes(i.kind)).map((i) => i.id);
    if (undone.length) fail(`the save of the world done leaves these items undone: ${undone.join(', ')} (tools/e2e-saves.mjs WORLD_DONE)`);
    const episodes = await playEpisodes();
    if (!episodes.length) fail('the world declares no episode (__game.episodes): it has no business in the part "episodes" (tools/worlds.mjs WORLDS_EPISODES)');
    await starsKept(`in the episodes of "${worldId}"`);
    const voice = await g(VOICE_NOW);
    console.log(`voice: ${voice.clips} clips sounded, lines left to the synthesizer: ${voice.synth.length ? voice.synth.join(' ') : 'none'}`);
    const used = await checkVoice('after the episodes');
    errors.push(...voiceProblems({ ...voice, laterBy: lostBy }));
    await page.reload(); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
    await shows('after a reload');
    await episodesAfterReload(episodes);
    console.log(`world "${worldId}": ${episodes.length} episode(s) played from the save of the world done: ${episodes.map((e) => e.id).join(', ')}; ${((Date.now() - started) / 1000).toFixed(0)}s`); /* clock: log-time */
    if (out) writeFileSync(out, JSON.stringify({ world: worldId, size: mode, online, only: 'episodes', episodes: episodes.map((e) => ({ id: e.id, due: e.due })) }, null, 1));
    return used;
  }

  // ---- the late steps only (the part "sky-late"): the world done, its cards of "play" closed, then 4b-4b''', 4e', 5a-5c ----
  if (late) {
    for (let n = 0; n < 12 && (await visible('#fanfare')); n++) { await closeCard('the stop point of "play"', async () => {}); await gameSeconds(0.5); }
    const undone = ((await itemsNow()) ?? []).filter((i) => !i.done && !OPTIONAL_KINDS.includes(i.kind)).map((i) => i.id);
    if (undone.length) fail(`the save of the world done leaves these items undone: ${undone.join(', ')} (tools/e2e-saves.mjs WORLD_DONE)`);
  }

  // ---- the seasons only (the part "sweet-seasons"): step 5c, the voice, and the report ----
  if (seasonsOnly) {
    for (let n = 0; n < 12 && (await visible('#fanfare')); n++) { await closeCard('the stop point of "play"', async () => {}); await gameSeconds(0.5); }
    const undone = ((await itemsNow()) ?? []).filter((i) => !i.done && !OPTIONAL_KINDS.includes(i.kind)).map((i) => i.id);
    if (undone.length) fail(`the save of the world done leaves these items undone: ${undone.join(', ')} (tools/e2e-saves.mjs WORLD_DONE)`);
    const seasons = await playSeasons();
    if (!seasons.length) fail('the world declares no season to check (__game.seasonChecks): it has no business in a part of seasons (tools/worlds.mjs SEASONS_PASSES)');
    await starsKept(`in the seasons of "${worldId}"`);
    const voice = await g(VOICE_NOW);
    console.log(`voice: ${voice.clips} clips sounded, lines left to the synthesizer: ${voice.synth.length ? voice.synth.join(' ') : 'none'}`);
    const used = await checkVoice('after the seasons');
    errors.push(...voiceProblems({ ...voice, laterBy: lostBy }));
    await checkCanvasText(g, errors, `${mode} ${worldId}`);
    console.log(`world "${worldId}": the seasons ${seasons.join(', ')} played from the save of the world done; ${((Date.now() - started) / 1000).toFixed(0)}s`); /* clock: log-time */
    if (out) writeFileSync(out, JSON.stringify({ world: worldId, size: mode, online, only: 'seasons', seasons }, null, 1));
    return used;
  }

  // ---- 4. the items ----
  const seenTypes = new Set();
  /** The steps of chains played as a task in the world, "<id> <step>", in the order the pass met them. */
  const metWorld = [];
  /** The skill each of them recorded once solved ("<id> <step>" -> the skill, null - none): the report's `worldSkills`. */
  const metSkills = {};
  const worldState = () => g(() => window.__game.worldTask.state);
  /**
   * A task in the world is open in `item` (src/game/worldtasks/core.ts): it must be at a step the chain declares
   * (`inWorld`), and it is played in the steps of WORLD_TASK_STEPS through the debug door (__game.worldTask), whatever
   * its kind. `again` is the item's action. Every failure names the chain and the step.
   */
  const playWorldTask = async (item, where, again) => {
    const first = await worldState();
    const { step, error } = worldStepOf(item, await partNow(), first?.kind);
    if (error) fail(`${where}: ${error}`);
    // a task of a puzzle of several in one step (the clock, WORLD-24; the feeding clock, WORLD-33, three of one kind): each
    // is met once, by its number in the step, the step by its last
    const stage = first?.stage ?? null, last = !stage || stage[0] >= stage[1];
    const key = `${item.id} ${step}`, met = last ? key : `${key} ${first.kind} ${stage[0]}`;
    if (metWorld.includes(met)) fail(`${where}: the task in the world of step ${step + 1} is open again after it was solved`);
    const name = `${where}, step ${step + 1}, the task in the world "${first.kind}"`;
    const bad = (what, list) => { if (list.length) fail(`world task: ${mode} ${name}: ${what}: ${list.join('; ')}`); };
    // the cat's bubble lies over no thing of the task (bubbleProblems), on the frame of its opening and of every rung
    const cover = async (tag) => bad(`the bubble over the task (${tag})`, bubbleProblems(await g(bubbleOverTask)));
    // nothing of the world stands on the task's own place (insideProblems), seen once it opens
    const onPlace = async () => bad('a) open, a thing of the world on its place', insideProblems(await g(() => window.__game.worldTask.inside?.() ?? null)));
    let before = null, middle = [], mistakes = 1;
    const played = [], skilled = !(item.noSkill ?? []).includes(step);
    for (const st of WORLD_TASK_STEPS) {
      if (st === 'open') {
        bad('a) open', openProblems(await worldState(), first.kind));
        before = await g(RECORD, worldId);
        // the camera glides to the task's frame: its size on the screen is measured once it is there
        await gameUntil(() => false, null, 2);
        const sizes = await g(() => {
          const d = window.__game.worldTask.targets?.(), cam = window.__game.camera, V = window.__game.THREE?.Vector3;
          if (!d || !cam || !V) return [];
          const right = new V(1, 0, 0).applyQuaternion(cam.quaternion);
          const px = (p) => { const s = p.clone().project(cam); return new V((s.x * 0.5 + 0.5) * innerWidth, (-s.y * 0.5 + 0.5) * innerHeight, 0); };
          return (d?.all ?? []).map((t) => {
            if (t.r === null || t.r === undefined) return { px: null, right: t.right };
            const p = new V(...t.pos);
            return { px: 2 * px(p).distanceTo(px(p.clone().addScaledVector(right, t.r))), right: t.right };
          });
        });
        bad('a) open, the size of its things on the screen', tapSizeProblems(sizes));
        const measured = sizes.filter((t) => t.px !== null);
        if (measured.length) console.log(`world task: ${first.kind}: the things to tap ${measured.map((t) => Math.round(t.px)).join(', ')} px across (at least ${MIN_TAP_PX})`);
        const blocked = blockerProblems(await g(() => window.__game.worldTask.blockers?.() ?? null));
        if (blocked.length) console.log(`world task: ${first.kind}: not seen whole: ${blocked.join('; ')}`);
        if (SEEN_WHOLE.includes(worldId)) bad('a) open, seen whole', blocked);
        await shot(`world-task-${first.kind}`); await cover('open'); await onPlace();
      } else if (st === 'wrong') {
        // as many wrong moves as the kind asks for - three unless it says why fewer (LEARN-10), each after the course of the one before
        mistakes = Math.max(1, await g(() => window.__game.worldTask.mistakes ?? 3));
        for (let n = 1; n <= mistakes; n++) {
          const v0 = await g(() => ({ starts: { ...(window.__starts ?? {}) }, synth: window.__game.voice.synth.length }));
          if (!(await g(() => window.__game.worldTask.wrong()))) fail(`world task: ${mode} ${name}: b) no wrong move ${n === 1 ? '' : `${n} `}can be made through the door`);
          // the course of the mistake: "try again" and the hint are said to their end, then the rung shows
          const rung = Math.min(n, 3);
          if (!(await gameUntil(([k, r]) => { const t = window.__game.worldTask.state; return !t || (t.phase === 'input' && t.wrongs === k && t.rung >= r); }, [n, rung], PLAYS))) {
            fail(`world task: ${mode} ${name}: b) the course of the wrong move ${n === 1 ? '' : `${n} `}did not come back to input on rung ${rung} in ${PLAYS} s of game time: ${JSON.stringify(await worldState())}`);
          }
          const voice = await g((was) => ({
            started: Object.keys(window.__starts ?? {}).filter((k) => window.__starts[k] > (was.starts[k] ?? 0)),
            synth: window.__game.voice.synth.slice(was.synth), line: window.__game.line, muted: window.__game.save.vol.voice === 0,
          }), v0);
          bad(n === 1 ? 'b) a wrong move' : `b) wrong move ${n}`, wrongProblems(await worldState(), voice, n));
          // what the rung lights (LEARN-10, `lit` of the door's targets): nothing after the first, only right things after the third
          // read once the task shows its things to tap again (a move of its own may still play: a hop back, say)
          await gameUntil(() => (window.__game.worldTask.targets()?.all?.length ?? 0) > 0, null, PLAYS);
          bad(`b) the rung ${rung}`, litProblems((await g(() => window.__game.worldTask.targets()))?.all ?? [], rung));
          await shot(`world-task-${first.kind}-hint${n}`); await cover(`hint${n}`);
        }
        if (mistakes > 1) console.log(`world task: ${first.kind}: ${mistakes} wrong moves, each back to waiting on its rung (${Array.from({ length: mistakes }, (_, i) => Math.min(i + 1, 3)).join(', ')}) with its clips`);
      } else if (st === 'half') {
        // a kind that keeps its middle: right moves to about its half, then it is left there (c) and come back to (d)
        const made = await g(() => window.__game.worldTask.half?.() ?? 0);
        if (!made) continue;
        // the last piece of it lands in the world's time; the middle is what the task says it is then
        await gameUntil(() => false, null, REACTS);
        const rec = await g(RECORD, worldId);
        bad('the middle', halfProblems(rec.state, made, rec, mistakes));
        middle = [...rec.state.progress];
        before = rec;
        await shot(`world-task-${first.kind}-half`);
        console.log(`world task: ${first.kind}: ${made} right move(s) made, its middle ${JSON.stringify(middle)} kept in the stored save`);
      } else if (st === 'close') {
        if (!(await g(() => window.__game.worldTask.close()))) fail(`world task: ${mode} ${name}: c) the door found no task to close`);
        if (!(await gameUntil(() => !window.__game.worldTask.state && !window.__game.busy, null, REACTS))) fail(`world task: ${mode} ${name}: c) after its close button the task or its scene is still on`);
        bad('c) closed', closeProblems(before, await g(RECORD, worldId)));
        if (!(await walks())) fail(`world task: ${mode} ${name}: c) closed: the heroine does not walk`);
      } else if (st === 'again') {
        await again();
        // a task that opens where she goes (the sea's shell lock at the gate, WorldTask.endsInWorld): the action asks for
        // it again, and the world's move (__game.cheat) brings her there. Not while a talk holds her: the character says
        // its words first (the owl's steps: a clip of 8 s), and the task opens after them - a move of the world then
        // would solve it the moment it opened (CI 46450802478, d) "solved"). The look and the move are one call in the
        // page: no frame between them in which the task could open.
        for (let i = 0; i < 3 && !(await gameUntil(() => !!window.__game.worldTask.state, null, REACTS));) {
          const how = await g(() => (window.__game.worldTask.state ? 'open' : window.__game.busy ? 'busy' : window.__game.cheat()));
          if (how === 'open' || !how) break;
          if (how === 'busy') await gameUntil(() => !!window.__game.worldTask.state || !window.__game.busy, null, PLAYS); else i++;
        }
        if (!(await gameUntil(() => !!window.__game.worldTask.state, null, STARTS))) fail(`world task: ${mode} ${name}: d) the action again did not open the task in ${STARTS} s of game time`);
        bad('d) opened again', openProblems(await worldState(), first.kind, middle));
        if (middle.length) console.log(`world task: ${first.kind}: opened anew in its middle ${JSON.stringify((await worldState()).progress)}`);
      } else if (st === 'solve') {
        if (!(await g(() => window.__game.worldTask.solve()))) fail(`world task: ${mode} ${name}: e) the door found no task to solve`);
        if (!last) {
          // not the puzzle's last task: it ends with its own skill recorded, the chain still at its step
          if (!(await gameUntil(() => !window.__game.worldTask.state && !window.__game.busy, null, STARTS))) fail(`world task: ${mode} ${name}: e) solved, but the task did not end in ${STARTS} s of game time`);
          const after = await g(RECORD, worldId);
          bad(`e) solved, task ${stage[0]} of the puzzle's ${stage[1]}`, stageProblems(before, after, item.id, step));
          metSkills[met] = recordedSkill(before, after);
          console.log(`world task: ${first.kind}: task ${stage[0]} of ${stage[1]} of the step, recorded in the skill "${metSkills[met]}", the chain still at its step`);
          played.push(st);
          continue;
        }
        const recorded = ([w, id, k]) => !window.__game.worldTask.state && (window.__game.save.worlds[w]?.quests?.[id] ?? 0) > k;
        if (!(await gameUntil(recorded, [worldId, item.id, step], STARTS))) fail(`world task: ${mode} ${name}: e) solved, but the task did not end with its step recorded in ${STARTS} s of game time`);
        const after = await g(RECORD, worldId);
        bad('e) solved', solveProblems(before, after, item.id, step, skilled));
        metSkills[key] = recordedSkill(before, after);
        if (skilled) console.log(`world task: ${first.kind}: recorded in the skill "${metSkills[key]}"`);
        // what the world does once a task played at length is done (the house's door opens, the scales stay balanced):
        // pictured after it
        if (middle.length || mistakes > 1) { await gameUntil(() => false, null, REACTS); await shot(`world-task-${first.kind}-done`); }
      }
      played.push(st);
    }
    metWorld.push(met);
    const kept = middle.length ? `${middle.length} right move(s) kept as its middle, ` : '';
    const wrongs = mistakes === 1 ? 'a wrong move on rung 1 with its clips' : `${mistakes} wrong moves on their rungs with their clips`;
    console.log(`world task: ${item.id} step ${step + 1} "${first.kind}": ${played.join(', ')} - opened waiting, ${wrongs}, ${kept}closed with nothing recorded and the heroine walking, opened anew${middle.length ? ' in its middle' : ''}, solved and recorded${skilled ? '' : ' in no skill'}`);
  };
  /**
   * The Sky Islands (`__game.skyRays`): a task done whose chain's next step is the ray - the ray shines at once, taken with
   * no way back to the resident (without this the pass went back and talked, and the talk lit it: a child was left on the
   * islet with nothing to find, 2026-12-23).
   */
  const rayAtOnce = async (item, where) => {
    if (item?.kind !== 'chain') return;
    const dark = await g(([w, id]) => {
      const G = window.__game, def = G.npcs.find((n) => n.def.id === id)?.def;
      return !!G.skyRays && def?.steps[G.save.worlds[w]?.quests?.[id] ?? 0] === 'part' && !G.skyRays.shining().includes(id);
    }, [worldId, item.id]);
    if (dark) fail(`${where}: its task is done and its ray does not shine: she would have to go back and talk`);
  };
  /** The panel task that is open: pictured and its question checked at the first meeting of its type, then solved. */
  const solveTask = async (where) => {
    const t = await g(() => ({ type: document.querySelector('#taskStage').className.split(' t-')[1].split(' ')[0], planned: window.__game.inTask }));
    if (!t.planned) errors.push(`world "${worldId}": a task is open, but the planner of spoken lines does not know it`);
    if (!seenTypes.has(t.type)) {
      seenTypes.add(t.type);
      // the question is in the bubble and the task has ended its own show (a sequence to repeat is shown first)
      await page.waitForFunction(() => !document.querySelector('#bubble').classList.contains('hidden') && window.__game.line !== null
        && !document.querySelector('#taskStage').classList.contains('watch'), null, { timeout: T(20000) }).catch(() => {}); /* clock: dom-anim */
      await shot(`task-${t.type}`);
      if (QUESTIONS[t.type]) await checkQuestion(t.type);
    }
    if (!(await g(() => window.__game.cheat()))) fail(`__game.cheat() did nothing for the "${t.type}" task of ${where}`);
    return t.type;
  };
  /**
   * Drives what is going on to its end. With an item: until it is done and nothing is going on; `again` repeats its
   * action when nothing is going on and it is still not done. Without one: until the controls are back, or an item of
   * the description has come on (the caller then does that item). `picture(name)` takes a picture once.
   */
  const drive = async (item, where, again, picture) => {
    const id = item?.id ?? null, g0 = await gameNow(), t0 = Date.now(); /* clock: stuck-guard */
    let was = item ? markOf(item, await partNow()) : null;
    let fruitless = 0, cheats = 0, moves = 0, taps = 0, cards = 0, played = false;
    for (;;) {
      const s = await stateOf(id);
      if (s === 'over') return;
      // the guard of the item (STUCK_CEILING): E2E_STUCK_MS of game time, or that times STUCK_CEILING of the clock
      const game = (await gameNow()) - g0, wall = Date.now() - t0, ceiling = T(stuckMs) * STUCK_CEILING; /* clock: stuck-guard */
      if (game > stuckMs / 1000 || wall > ceiling) {
        const holds = await g(() => ({ busy: window.__game.busy, voice: window.__game.voiceNow ?? null }));
        fail(`item stuck: ${where} is not over after ${Math.round(game)} s of game time and ${Math.round(wall / 1000)} s of the clock `
          + `(E2E_STUCK_MS: ${stuckMs / 1000} s of game time, ${Math.round(ceiling / 1000)} s of the clock): it is "${s}", ${JSON.stringify(holds)}; `
          + `the screen: ${JSON.stringify(await g(SCREEN_NOW).catch(() => null))}`);
      }
      if (s === 'card') {
        if (++cards > 20) fail(`${where}: the card of the fanfare does not close`);
        await closeCard(where, () => picture(`card-${id}`));
      } else if (s === 'dare') {
        // whether it comes depends on her level and run (adaptive sizes): put off - nothing given, nothing recorded
        await tapOn('#dare_no').catch((e) => fail(`${where}: «Іншим разом» of the card «А складніше зможеш?» cannot be pressed: ${why(e)}`));
        if (!(await leaves(id, 'dare', REACTS))) fail(`${where}: the card «А складніше зможеш?» stays after «Іншим разом»`);
        console.log(`dare: ${where}: the card came after a clean solve - put off`);
      } else if (s === 'world') {
        await playWorldTask(item, where, again);
        await rayAtOnce(item, where);
      } else if (s === 'task') {
        // a step the chain declares as played in the world must not come as a card
        if (item?.kind === 'chain' && worldStepOf(item, await partNow(), 'card').error === null) {
          fail(`${where}: a card instead of the task in the world declared at step ${Number((await partNow())?.quests?.[item.id] ?? 0) + 1} (inWorld: ${JSON.stringify(item.inWorld)})`);
        }
        if (++cheats > 5) fail(`${where}: __game.cheat() does not solve its task`);
        await solveTask(where);
        if (await leaves(id, 'task', 5)) cheats = 0;        // won, or gone
      } else if (s === 'won') {
        await page.waitForFunction(left(id, 'won'), null, { timeout: T(20000) }).catch(() => fail(`${where}: the solved task stays on the screen`)); /* clock: dom-anim */
      } else if (s === 'on') {
        if (!item) return;
        played = true;
        await picture(`item-${id}-on`);
        if (item.how === 'tap') {
          if (++taps > 20) fail(`${where} is still on after ${taps - 1} taps on the screen`);
          await tapScreen(); await leaves(id, 'on', REACTS);
        } else if (!(await leaves(id, 'on', PLAYS))) fail(`${where} is still on after ${PLAYS} s of game time: its "active" does not end`);
      } else if (s === 'busy') {
        if (!(await leaves(id, 'busy', PLAYS))) fail(`item stuck: ${where} - the game holds the controls for ${PLAYS} s of game time`);
      } else {
        // 'idle': nothing is going on and the item is not done. A task of the world itself (in the foreground or the
        // background) is not a panel: the world's cheat does its right move.
        const how = await g(() => window.__game.cheat());
        if (how) {
          if (++moves > 200) fail(`${where}: 200 moves of __game.cheat() did not end the "${how}" task of the world`);
          if (!seenTypes.has(how)) { seenTypes.add(how); await shot(`task-${how}`); }
          await leaves(id, 'idle', 0.7);
          continue;
        }
        // The action is tried again; an action that leaves the mark of the item as it was has done nothing.
        const now = markOf(item, await partNow());
        if (now.set && item.kind !== 'chain') fail(`${where} is not done, but its mark "${now.where}" is set in the save: its "done" does not read its mark`);
        fruitless = JSON.stringify(now.value) === JSON.stringify(was.value) ? fruitless + 1 : 0;
        was = now;
        if (fruitless >= TRIES) fail(`${where} was not done in the game: ${played ? 'it has played, and ' : ''}its action was tried ${TRIES} times and its mark "${now.where}" stays ${JSON.stringify(now.value)}`);
        await again();
        await leaves(id, 'idle', REACTS);
      }
    }
  };
  /** Does one item the way its plan says; fails with its id. */
  const doItem = async (item, steps) => {
    const where = itemName(item), t0 = Date.now(), starsBefore = await g(() => window.__game.save.stars); /* clock: log-time */
    const pictured = new Set();
    const picture = async (name) => { if (!pictured.has(name)) { pictured.add(name); await shot(name); } };
    const action = async () => {
      for (const s of steps) {
        if (s === 'started') {
          if (!(await gameUntil((i) => window.__game.items.some((x) => x.id === i && (x.active || x.done)), item.id, STARTS))) fail(`${where} plays by itself, but did not start in ${STARTS} s of game time`);
        } else if (s === 'stand') await stand(item.at);
        else if (s === 'button') {
          if (!(await button())) fail(`${where}: no action button at its place`);
          await picture(`item-${item.id}`);
        } else if (s === 'press') {
          // the world says what it says on the way first (a resident's invitation at a door, Imbir's into his room): a
          // press while another line sounds would take her in before it could start, and its voice would go unchecked
          await gameUntil(() => !window.__game.speaking, null, 15);
          await gameSeconds(0.3);
          await act();
        }
        else if (s === 'tap') await tapScreen();
      }
    };
    await action();
    await leaves(item.id, 'idle', REACTS);            // the game takes a press in its next frame
    await drive(item, where, action, picture);
    if (!pictured.size) await picture(`item-${item.id}`);
    await starsKept(`in ${where}`);
    const secs = ((Date.now() - t0) / 1000).toFixed(0); /* clock: log-time */
    await laterNote(`${item.kind} ${item.id}`);
    await magicKept(item);
    if (item.kind !== 'chain') { console.log(`item done: ${item.kind} ${item.id} by "${item.how}", ${secs}s`); return; }
    // a chain: the counter of the parts and the stars it gave
    const items = await itemsNow(), chains = items.filter((i) => i.kind === 'chain');
    const c = await g(() => ({ hud: document.querySelector('#crystals').textContent, stars: window.__game.save.stars }));
    const want = `${chains.filter((i) => i.done).length}/${chains.length}`;
    if (c.hud !== want) errors.push(`crystals: ${mode} ${worldId}: the counter shows ${c.hud} with ${want.replace('/', ' of ')} chains done`);
    if (!(c.stars > starsBefore)) errors.push(`stars: ${mode} ${worldId}: the chain of "${item.id}" gave no stars (${starsBefore} -> ${c.stars})`);
    console.log(`chain done: ${item.id} (${markOf(item, await partNow()).value} steps), ${secs}s, counter ${c.hud}, stars ${starsBefore} -> ${c.stars}`);
  };
  /**
   * The magic of the world (WORLD-09), when the world has one (`__game.magic`): after every item, it heads for what the
   * save says - PART_MAGIC a chain done (its part of the artifact given back), 1 with the finale; no reload needed.
   */
  const magicKept = async (item) => {
    const m = await g((id) => (window.__game.magic ? { target: window.__game.magic.target, final: window.__game.save.worlds?.[id]?.final === true } : null), worldId);
    if (!m) return;
    const done = (await itemsNow()).filter((i) => i.kind === 'chain' && i.done).length, want = m.final ? 1 : Math.min(1, done * PART_MAGIC);
    if (Math.abs(m.target - want) > 1e-9) errors.push(`magic: ${mode} ${worldId}: after ${itemName(item)} the magic heads for ${m.target}, expected ${want} (${done} chains done${m.final ? ', the finale' : ''})`);
    else console.log(`magic: after ${item.kind} ${item.id} - ${want.toFixed(2)}`);
  };
  /** The order of `after`: at the place of an item that comes after an undone one, nothing can be done yet. */
  const orderKept = async (items) => {
    for (const it of heldBack(items)) {
      await stand(it.at);
      await gameSeconds(SETTLES);
      const now = (await itemsNow()).find((x) => x.id === it.id);
      const waits = it.after.filter((a) => !items.find((x) => x.id === a)?.done).join(', ');
      if (now.done || now.active) errors.push(`order: ${mode} ${worldId}: ${itemName(it)} was done by standing at its place before ${waits}: the game does not keep the order of "after"`);
      else if (it.how === 'act' && await visible('#btnAct')) errors.push(`order: ${mode} ${worldId}: ${itemName(it)} has its action button before ${waits} are done: the game does not keep the order of "after"`);
    }
  };

  const did = [];           // the ids of the items in the order the pass did them
  if (!late) for (let spawned = false; ;) {
    await drive(null, did.length ? `after the item "${did[did.length - 1]}"` : 'after "play"', null, async () => {});
    const items = (await itemsNow()).filter((i) => !OPTIONAL_KINDS.includes(i.kind));
    const step = nextStep(items, did);
    if (step.end) break;
    if (step.stuck) fail(`no item can be done next: ${step.stuck.join(', ')} are not done, and each comes after an item that is not`);
    if (step.again) fail(`${itemName(step.item)} is asked for again: it does not stay done`);
    if (step.error) fail(`${itemName(step.item)}: ${step.error}`);
    // the first moment nothing plays by itself: the world as the player gets it, and the order of "after"
    if (!spawned && !step.item.active) { spawned = true; await shot('01-spawn'); await orderKept(items); }
    await doItem(step.item, step.steps);
    did.push(step.item.id);
  }

  // ---- 4b. the easel (PLAY-29): she comes to it, its action button opens its card; no piece is found yet ----
  if (!skipLate) {
    const easel = (await itemsNow()).find((i) => i.kind === 'easel');
    if (easel) {
      const where = itemName(easel);
      // as a child comes to it: the stop point of "play" over - a save of the world done brings an achievement's card there,
      // closed as a child does (it stands over the action button) - and the lines on their way said: the easel's own word
      // (easel_hi, a hint) is turned away while the card's line still sounds
      if (!(await comesClosingCards(() => window.__game.ach.plays > 0 && window.__game.ach.scene === null && !window.__game.speaking && window.__game.waiting.length === 0, null, 40, where))) {
        fail(`${where}: the stop point of "play" and the lines before the easel did not end; the screen: ${JSON.stringify(await g(SCREEN_NOW))}`);
      }
      await stand(easel.at);
      if (!(await button())) fail(`${where}: no action button at its place`);
      await act();
      if (!(await gameUntil(() => window.__game.easel.card.open, null, REACTS))) fail(`${where}: its card did not open`);
      const card = await g(() => window.__game.easel.card);
      await shot('item-easel'); await checkLinks('the easel');
      await g(() => document.getElementById('easelClose').click());
      if (!(await gameUntil(() => !window.__game.easel.card.open && !window.__game.paused, null, REACTS))) fail(`${where}: its card did not close by its cross`);
      console.log(`easel: its card opened at its place (${card.set.length} cells set, ${card.loose.length} pieces lying by it) and closed by its cross`);
      // its hints (the customer's word of 2026-11-27): with no piece found its sign glows steady and it is no goal; the
      // world's first piece (put in the save as a find would) starts the lead and the flicker once; every piece found,
      // it is the cat's goal. The finds are taken back after: this pass looks for none.
      const h0 = await g(() => window.__game.easel.hints);
      if (h0.sign !== 'on' || h0.goal || h0.leading) fail(`${where}: its hints with no piece found ${JSON.stringify(h0)}`);
      const pieces = await g(() => window.__game.collect.items.filter((i) => i.kind === 'piece').map((i) => i.id));
      const before = await g((w) => { const ws = window.__game.save.worlds[w]; return { found: [...(ws.found ?? [])], led: ws.flags.easel_led ?? null }; }, worldId);
      await g(([w, id]) => { const ws = window.__game.save.worlds[w]; ws.found = [...(ws.found ?? []), id]; }, [worldId, pieces[0]]);
      // the lead starts (its flag) and ends at once: she stands at the easel already
      if (!(await gameUntil(() => window.__game.easel.hints.led, null, REACTS))) fail(`${where}: the first piece found did not start the lead to it`);
      const h1 = await g(() => window.__game.easel.hints);
      if (h1.sign !== 'flicker' || h1.leading || h1.goal) fail(`${where}: its hints after the first piece, by the easel ${JSON.stringify(h1)}`);
      await g(([w, ids]) => { const ws = window.__game.save.worlds[w]; ws.found = [...new Set([...ws.found, ...ids])]; }, [worldId, pieces]);
      const h2 = await g(() => window.__game.easel.hints);
      if (!h2.goal) fail(`${where}: every piece found, it is not the cat's goal ${JSON.stringify(h2)}`);
      // the cat's sparkles (src/game/guide.ts), the easel their goal now (the pass comes here with the rest of the world
      // done: no other goal): as the world fades them; a tap on the cat (`ask`, as player.ts does) shows the whole trail
      const s0 = await g(() => window.__game.guide.state);
      await g(() => window.__game.guide.ask());
      if (!(await gameUntil(() => window.__game.guide.state.show === 'trail' && window.__game.guide.state.asked, null, REACTS))) fail(`${where}: asked by a tap on the cat, the sparkles did not show the way ${JSON.stringify(await g(() => window.__game.guide.state))}`);
      console.log(`the cat's sparkles: ${JSON.stringify(s0)} before, the whole trail once asked`);
      await g(([w, b]) => { const ws = window.__game.save.worlds[w]; ws.found = b.found; if (b.led === null) delete ws.flags.easel_led; else ws.flags.easel_led = b.led; }, [worldId, before]);
      lateRan.push('easel');
      console.log(`easel hints: the sign steady, the first of ${pieces.length} pieces led to it and made it flicker, all of them made it the cat's goal`);
    }
  }

  // ---- 4b'. the place of the world's potion (part C2b of the cauldron, src/game/potion-place.ts), while the places are on
  // (its item: src/game/potion-item.ts): at its foot, without the potion, nothing is taken; the cat tells of it when
  // the potion can be brewed (its recipe shown) - or has, on the way here this visit (said once a visit) - and is silent
  // when it cannot; the potion put into her stock is drunk by its own button there,
  // and it acts; the place is hers by the world's own effect within a while (the sea's bubble lifts her), else she is
  // put at its goal (the light jump and the cloud path take her there; the pass stands at an item's place, as for every
  // item): taken, its stars given, its item done.
  if (!skipLate) {
    const item = (await itemsNow()).find((i) => i.kind === 'potion');
    if (item) {
      const where = itemName(item), place = () => g((w) => window.__game.potions.place(w), worldId);
      const said = () => g(() => window.__game.line === 'potion_place' || Object.keys(window.__starts ?? {}).some((k) => k.includes('potion_place')));
      await gameUntil(() => !window.__game.busy && !window.__game.speaking, null, 30);
      await stand(item.at);
      const p0 = await place();
      if (!p0) fail(`${where}: the world made no place of its potion (__game.potions.place)`);
      if (!p0.around) fail(`${where}: its place (at) is not at the foot of the place ${JSON.stringify(p0)}`);
      if (p0.taken) fail(`${where}: taken before the pass came to it`);
      const told = (await said()) || await gameUntil(() => window.__game.line === 'potion_place', null, REACTS);
      if (!p0.brewable && told) fail(`${where}: the cat told of a potion whose recipe is not shown`);
      const away = await g(() => (window.__game.dropped ?? []).some((d) => JSON.stringify(d).includes('potion_place')));
      if (away) fail(`${where}: the cat's word of the potion (potion_place) was turned away by the planner of spoken lines`);
      await gameSeconds(1);
      if ((await place()).taken) fail(`${where}: taken at its foot without the potion`);
      const stars0 = await g(() => window.__game.save.stars);
      await g((id) => { const s = window.__game.save; s.supplies = { ...(s.supplies ?? {}), [id]: 1 }; }, p0.potion);
      const button = `#supplies .sup[data-id="${p0.potion}"]`;
      if (!(await gameUntil((sel) => !!document.querySelector(sel), button, REACTS))) fail(`${where}: the row of potions has no button of ${p0.potion}`);
      // the kinds stand behind the flask (src/ui/supplies.ts): opened by a tap, then the potion
      await tapOn('#supplies .flask').catch((e) => fail(`${where}: the flask of the potions cannot be pressed: ${why(e)}`));
      await tapOn(button).catch((e) => fail(`${where}: the button of its potion cannot be pressed: ${why(e)}`));
      if (!(await gameUntil((w) => window.__game.potions.place(w).acting, worldId, REACTS))) fail(`${where}: its potion drunk by its button does not act ${JSON.stringify(await place())}`);
      let by = 'by its effect';
      if (!(await gameUntil((w) => window.__game.potions.place(w).taken, worldId, 6))) {
        by = 'at its goal';
        await g((a) => window.__game.hero.root.position.set(a.x, a.y, a.z), p0.at);
        if (!(await gameUntil((w) => window.__game.potions.place(w).taken, worldId, REACTS))) fail(`${where}: with its potion acting, at its goal, it was not taken ${JSON.stringify(await place())}`);
      }
      const stars = (await g(() => window.__game.save.stars)) - stars0;
      if (!(stars > 0)) fail(`${where}: taken, but no stars given`);
      if (!(await itemsNow()).find((i) => i.id === item.id)?.done) fail(`${where}: taken, but its item is not done`);
      await shot('item-potion');
      // its lines end before the next block (the cat's word of the potion, of the place found): none turned away there
      await gameUntil(() => !window.__game.busy && !window.__game.speaking, null, 30);
      const word = !p0.brewable ? 'none (its recipe not shown yet)' : told ? 'heard' : 'said before on the way (once a visit)';
      lateRan.push('potion');
      console.log(`potion: the place of ${p0.potion} - at its foot not taken, the cat's word ${word}; drunk by its button, taken ${by}, ${stars} stars`);
    }
  }

  // ---- 4b''. the resident's ask of a potion (part C2 of the cauldron, src/game/potion-ask.ts), while the potions are on:
  // its chain done, she talks to it again. Its potion's world not open yet (as in this pass): it hints once (a promise on
  // the book's page «Рецепти»), then its talk goes on as always. Then the pass opens that world in the save for the step
  // (__game.potions.openFor, taken away after it): it asks once, the choice comes, «Обмін» shows the card of the ask,
  // «Віддати» gives the potion of her stock - 15 stars, its thanks; never asked again.
  if (!skipLate) {
    const a = await g((w) => window.__game.potions?.ask?.(w) ?? null, worldId);
    if (a && a.stage !== 'off') {
      const where = `the ask of ${a.who} (${a.potion})`, flags = () => g((w) => window.__game.potions.flags(w), a.who);
      const stage = () => g((w) => window.__game.potions.ask(w).stage, worldId);
      const choice = (id) => g((i) => !!document.querySelector(`#trade:not(.hidden) #talk_${i}`), id);
      const quiet = () => gameUntil(() => !window.__game.busy && !window.__game.speaking, null, 30);
      // its talk to its end: a trade of today's choice - «Бувай» (the trades are the block "trade"'s); its game solved
      const talkOn = async () => {
        await gameUntil(() => !!document.querySelector('#trade:not(.hidden) #talk_bye') || !document.getElementById('task').classList.contains('hidden') || !window.__game.busy, null, PLAYS);
        if (await choice('bye')) await tapOn('#talk_bye').catch((e) => fail(`${where}: «Бувай» cannot be pressed: ${why(e)}`));
        await drive(null, where, async () => {}, async () => {});
        await quiet();
      };
      await quiet();
      // the pass holds the trades (src/game/trade.ts tradeHold: a finished chain replayed meets no choice), the asks
      // with them: let go for this step, held again after it
      const held = await g(() => window.__game.trade?.held === true);
      if (held) await g(() => window.__game.trade.release());
      let opened = [];
      try {
        let hinted = false;
        if (a.stage === 'hint') {
          if ((await flags()).hint) fail(`${where}: hinted before she talked to it`);
          await g((w) => window.__game.talk(w), a.who);
          if (a.hints && !(await gameUntil((w) => window.__game.potions.flags(w).hint, a.who, REACTS))) fail(`${where}: its hint did not come in a talk after its chain`);
          await talkOn();
          // one with no hint of its own (the sky's) says nothing of it, its talk as always
          if (!a.hints && (await flags()).hint) fail(`${where}: it has no hint, but its hint is marked`);
          if ((await stage()) !== 'hint') fail(`${where}: a hint, then the stage moved on`);
          hinted = true;
          opened = await g((w) => window.__game.potions.openFor(w), worldId);
          if ((await stage()) !== 'ask') fail(`${where}: its potion's worlds open (${opened.join(', ')}), the stage is ${await stage()}`);
        }
        if ((await stage()) === 'ask') {
          const stars0 = await g(() => window.__game.save.stars);
          await g((id) => { const s = window.__game.save; s.supplies = { ...(s.supplies ?? {}), [id]: 1 }; }, a.potion);
          await g((w) => window.__game.talk(w), a.who);
          if (!(await gameUntil(() => !!document.querySelector('#trade:not(.hidden) #talk_trade'), null, PLAYS))) fail(`${where}: no choice (play, trade, bye) in a talk after its chain`);
          if (!(await flags()).asked) fail(`${where}: the choice came, its ask not marked as said`);
          await shot('ask-choice');
          await tapOn('#talk_trade').catch((e) => fail(`${where}: «Обмін» cannot be pressed: ${why(e)}`));
          if (!(await gameUntil(() => !!document.querySelector('#trade:not(.hidden) #tradeGo'), null, REACTS))) fail(`${where}: «Обмін» shows no card of the ask`);
          await shot('ask-card');
          await tapOn('#tradeGo').catch((e) => fail(`${where}: «Віддати» cannot be pressed: ${why(e)}`));
          if (!(await gameUntil((w) => window.__game.potions.flags(w).given, a.who, REACTS))) fail(`${where}: «Віддати» pressed, the potion not given`);
          await drive(null, where, async () => {}, async () => {});
          await quiet();
          const left = await g((id) => window.__game.save.supplies?.[id] ?? 0, a.potion), stars = (await g(() => window.__game.save.stars)) - stars0;
          if (left !== 0) fail(`${where}: given, but the potion is still in her stock (${left})`);
          if (stars < 15) fail(`${where}: given, ${stars} stars (15 at least)`);
          if ((await stage()) !== 'given') fail(`${where}: given, the stage is not "given"`);
          lateRan.push('ask');
          console.log(`ask: ${a.who}${hinted ? ` ${a.hints ? 'hinted at' : 'silent of (no hint of its own)'} ${a.potion} (its world not open), then with ${opened.join(', ') || 'nothing'} open` : ''} asked it, «Обмін» -> «Віддати»: given, ${stars} stars`);
        }
      } finally {
        if (opened.length) await g((ids) => window.__game.potions.close(ids), opened);
        if (held) await g(() => window.__game.trade.hold());
      }
    }
  }

  // ---- 4b'''. the world's wings (src/game/world-wings.ts): its resident, its chain done, offers them in the choice of
  // its talk, its words of offering once. With the stars but not the potion the card's «Обміняти» is off - «Не зараз»,
  // nothing goes; with the potion «Обміняти» takes the potion and the price, the wings are hers, its words of giving, the
  // book's mark. The pass gives the save the stars of the price and the potion (the price is paid out of them); the one
  // fall of the stars by the price is struck out of the watch (window.__stars), any other fall stays an error.
  if (!skipLate) {
    const w = await g(() => window.__game.wings?.() ?? null);
    if (w && !w.given) {
      const where = `the wings of ${w.who} (${w.wings})`, now = () => g(() => window.__game.wings());
      const quiet = () => gameUntil(() => !window.__game.busy && !window.__game.speaking, null, 30);
      const toChoice = async () => {
        await g((who) => window.__game.talk(who), w.who);
        if (!(await gameUntil(() => !!document.querySelector('#trade:not(.hidden) #talk_trade'), null, PLAYS))) fail(`${where}: no choice (play, trade, bye) in a talk after its chain`);
        await tapOn('#talk_trade').catch((e) => fail(`${where}: «Обмін» cannot be pressed: ${why(e)}`));
        if (!(await gameUntil(() => !!document.querySelector('#trade:not(.hidden) #tradeGo'), null, REACTS))) fail(`${where}: «Обмін» shows no card of the wings`);
      };
      await quiet();
      await starsKept(`before ${where}`);
      const held = await g(() => window.__game.trade?.held === true);
      if (held) await g(() => window.__game.trade.release());
      try {
        // the stars given stored in the same call (the watch wants a star won stored in its very frame; a slow runner draws
        // a frame between two calls), as the shop's blocks of tools/shot.mjs give theirs
        await g(({ price, potion }) => { const s = window.__game.save; s.stars += price; s.supplies = { ...(s.supplies ?? {}) }; delete s.supplies[potion]; localStorage.setItem('amw-save', JSON.stringify(s)); }, w);
        const stars0 = await g(() => window.__game.save.stars);
        await toChoice();
        if (!(await now()).offered) fail(`${where}: the choice came, its words of offering not marked as said`);
        if (!(await g(() => document.querySelector('#tradeGo').disabled))) fail(`${where}: no potion in her stock, «Обміняти» is on`);
        await shot('wings-short');
        await tapOn('#tradeLater').catch((e) => fail(`${where}: «Не зараз» cannot be pressed: ${why(e)}`));
        await drive(null, where, async () => {}, async () => {});
        await quiet();
        if ((await now()).given || (await g(() => window.__game.save.stars)) !== stars0) fail(`${where}: «Не зараз» with the potion short - something went`);
        await g((potion) => { const s = window.__game.save; s.supplies = { ...(s.supplies ?? {}), [potion]: 1 }; }, w.potion);
        await toChoice();
        await shot('wings-card');
        await tapOn('#tradeGo').catch((e) => fail(`${where}: «Обміняти» cannot be pressed: ${why(e)}`));
        if (!(await gameUntil(() => window.__game.wings().given, null, REACTS))) fail(`${where}: «Обміняти» pressed, the wings are not hers`);
        // the price paid is the one fall of the stars the watch may see here (a purchase, as the shop's): exactly that one is struck out
        const fall = `${stars0} -> ${stars0 - w.price}`;
        // the watch writes the fall in a frame of its own: waited for, then struck out
        if (!(await gameUntil((f) => window.__stars.drops.includes(f), fall, REACTS))) fail(`${where}: given, but the stars did not fall by the price once (${fall})`);
        await g((f) => { const d = window.__stars.drops; d.splice(d.indexOf(f), 1); }, fall);
        await drive(null, where, async () => {}, async () => {});
        await quiet();
        const after = await now(), paid = stars0 - (await g(() => window.__game.save.stars)), left = await g((id) => window.__game.save.supplies?.[id] ?? 0, w.potion);
        if (paid !== w.price) fail(`${where}: given, ${paid} stars paid (${w.price} asked)`);
        if (left !== 0) fail(`${where}: given, but the potion is still in her stock (${left})`);
        if (after.mark !== 'given') fail(`${where}: given, the book's mark is ${after.mark}`);
        lateRan.push('wings');
        console.log(`wings: ${w.who} offered ${w.wings} for ${w.potion} and ${w.price} stars; short of the potion - «Обміняти» off, nothing went; with it - hers, ${paid} stars paid, the book's mark kept`);
      } finally {
        if (held) await g(() => window.__game.trade.hold());
      }
    }
  }

  // ---- 4c. the mysterious stars (PLAY-24, src/game/mystery.ts), in a world that names their places ----
  // The hold of the walkthrough (R61) is let go for the step, the day set by the lever: the places do not depend on the
  // real date. Ten stars of the day, the cat's line of the day; with a `showR` the stars are drawn by one of them and
  // not farther than it from all of them; at a star the action button opens a task of its kind; closed - nothing given,
  // it stays; opened again and solved - three stars, kept in the save under worlds.<id>, off the compass; the next day -
  // other places, nothing solved, the line again. The hold is pulled again after; the achievements' scenes held meanwhile.
  if (!late) {
    const places = await g(() => window.__game.mystery?.places ?? 0);
    if (places) {
      const ach = await g(() => window.__game.ach.held);
      await g(() => window.__game.ach.hold());
      try {
        await g(() => { window.__game.mystery.day('2030-01-01'); window.__game.mystery.release(); });
        if (!(await gameUntil(() => window.__game.mystery.today.length === 5, null, REACTS))) fail(`the mysterious stars: not five of the day once the hold is let go (${places} places)`);
        if (!(await gameUntil((w) => window.__game.save.worlds[w].mystery?.told === true, worldId, REACTS * 12))) fail(`the mysterious stars: the cat did not tell of the new stars of the day ${JSON.stringify(await g(() => ({ line: window.__game.line, speaking: window.__game.speaking, busy: window.__game.busy, later: window.__game.later, told: window.__game.save.worlds[window.__game.world]?.mystery, today: window.__game.mystery.today.length })))}`);
        const day1 = await g(() => window.__game.mystery.today.map((s) => ({ id: s.id, kind: s.kind, step: s.step, x: s.pos.x, z: s.pos.z })));
        // a green addition or subtraction star plays the world's game (src/game/motion), not the panel: the panel's star is a blue one, else any other
        const star = day1.find((s) => s.kind === 'blue') ?? day1.find((s) => !(s.kind === 'green' && ['add', 'sub'].includes(s.step))) ?? day1[0];
        const showR = await g(() => window.__game.mystery.showR);
        await stand({ x: star.x + 2.2, z: star.z + 2.2 });
        if (!(await g(() => window.__game.mystery.drawn))) fail(`the mysterious stars: not drawn by the ${star.kind} one`);
        await shot('mystery-star');
        let far = 'no showR';
        if (showR !== null) {
          // a place of the world of another day (on ground she walks), farther than showR from every star of today
          const all = await g(() => window.__game.mystery.placesAt);
          const away = all.find((p) => day1.every((t) => Math.hypot(t.x - p.x, t.z - p.z) > showR + 1));
          if (!away) fail(`the mysterious stars: no place of the world farther than ${showR} m from every star of the day`);
          await stand(away);
          const at = await g(() => [window.__game.hero.root.position.x, window.__game.hero.root.position.z]);
          if (day1.some((t) => Math.hypot(t.x - at[0], t.z - at[1]) <= showR)) fail(`the mysterious stars: she was moved from the place ${away.x.toFixed(1)}, ${away.z.toFixed(1)} to ${at.map((v) => v.toFixed(1))}, near a star`);
          if (await g(() => window.__game.mystery.drawn)) fail(`the mysterious stars: drawn at ${at.map((v) => v.toFixed(1))}, farther than ${showR} m from every one`);
          far = `at the place ${at.map((v) => v.toFixed(1)).join(', ')} none drawn (showR ${showR})`;
          if ((await g(() => window.__game.mystery.unsolved().length)) !== 5) fail('the mysterious stars: not drawn, they left the compass');
        }
        const stars0 = await g(() => window.__game.save.stars);
        const openAt = async () => {
          await stand({ x: star.x + 1, z: star.z + 1 });
          if (!(await button())) fail(`the mysterious stars: no action button at the ${star.kind} star`);
          await act();
          if (!(await gameUntil(() => !!document.querySelector('#task:not(.hidden)'), null, REACTS * 2))) fail('the mysterious stars: the action button did not open the task of the star');
        };
        await openAt();
        const type = await g(() => [...document.querySelector('#taskStage').classList].find((c) => c.startsWith('t-') && c !== 't-stage')?.slice(2));
        if (type !== star.step && !(star.step === 'compare' && type === 'signs') && !(star.kind === 'blue' && type.startsWith('en_'))) fail(`the mysterious stars: the ${star.kind} star opened "${type}", not "${star.step}"`);
        await tapOn('#taskClose').catch((e) => fail(`the mysterious stars: the close button cannot be pressed: ${why(e)}`));
        if (!(await gameUntil(() => !window.__game.busy, null, REACTS * 2))) fail('the mysterious stars: the closed task did not give the controls back');
        const kept = await g(([w, id]) => ({ stars: window.__game.save.stars, solved: window.__game.save.worlds[w].mystery?.solved ?? [], open: window.__game.mystery.unsolved().length, still: !window.__game.mystery.today.find((s) => s.id === id).solved }), [worldId, star.id]);
        if (kept.stars !== stars0 || kept.solved.length || kept.open !== 5 || !kept.still) fail(`the mysterious stars: closed, the star did not stay as it was: ${JSON.stringify(kept)}`);
        await openAt();
        await g(() => window.__game.cheat());
        if (!(await gameUntil(([w, id]) => (window.__game.save.worlds[w].mystery?.solved ?? []).includes(id) && !window.__game.busy, [worldId, star.id], REACTS * 4))) fail('the mysterious stars: the solved star is not kept in the save');
        const got = await g(() => window.__game.save.stars);
        { const pay = { green: 10, blue: 15, red: 25 }[star.kind]; if (got !== stars0 + pay) fail(`the mysterious stars: a solved ${star.kind} star gave ${got - stars0} stars, not ${pay}`); }
        if (!(await g(([w, id]) => JSON.parse(localStorage.getItem('amw-save') || '{}').worlds?.[w]?.mystery?.solved?.includes(id), [worldId, star.id]))) fail('the mysterious stars: the solved star is not stored');
        if ((await g(() => window.__game.mystery.unsolved().length)) !== 4) fail('the mysterious stars: the solved star is still among the unsolved ones (the compass)');
        // (before the next day is set: the day of the game's star is left behind with the star it solved)
        // the world's game of motion (src/game/motion; `__game.hop|rings|slide|ride|stork`): a green addition or subtraction star plays it -
        // the cross in the middle of it gives her back and the star stays; then she plays it with the keys to the end, as a child does
        const lever = await g(() => ['hop', 'rings', 'slide', 'ride', 'stork'].find((k) => typeof window.__game[k]?.state === 'function') ?? null);
        let played = 'no game of motion in the world';
        if (lever) {
          const day = await g(greenSumDay, '2030-02');
          if (!day) fail('the game of motion: no day of February 2030 has a green addition or subtraction star');
          await gameSeconds(0.5);
          const gs = await g(() => { const s = window.__game.mystery.today.find((s) => s.kind === 'green' && ['add', 'sub'].includes(s.step) && !s.solved); return { id: s.id, x: s.pos.x, z: s.pos.z }; });
          const had = await g(() => window.__game.save.stars);
          const startGame = async (what) => {
            await stand({ x: gs.x + 1, z: gs.z + 1 });
            if (!(await button())) fail(`the game of motion: no action button at the green star (${what})`);
            await act();
            if (!(await gameUntil((k) => window.__game[k].state() !== null, lever, REACTS * 3))) fail(`the game of motion: the green star opened no game (${what}); the panel: ${await g(() => !!document.querySelector('#task:not(.hidden)'))}`);
            await gameSeconds(1.5);
          };
          await startGame('to leave');
          const way = await g((k) => window.__game[k].way, lever);
          // the keys still lead her (a run goes ahead with the up arrow, a drift or a hop across with the side arrows)
          const at0 = await g((k) => ({ ...window.__game[k].state().at }), lever);
          const keyToMove = way === 'run' ? 'ArrowUp' : 'ArrowLeft';
          await page.keyboard.down(keyToMove); await gameSeconds(0.6); await page.keyboard.up(keyToMove);
          const at1 = await g((k) => ({ ...window.__game[k].state().at }), lever);
          if (Math.hypot(at1.a - at0.a, at1.d - at0.d) < 0.3) fail(`the game of motion (${lever}, ${way}): the key ${keyToMove} did not move her: ${JSON.stringify(at0)} -> ${JSON.stringify(at1)}`);
          await page.keyboard.press('Escape');
          if (!(await gameUntil((k) => window.__game[k].state() === null && !window.__game.busy, lever, REACTS * 3))) fail('the game of motion: the cross did not close the game');
          const left = await g(([w, id]) => ({ stars: window.__game.save.stars, solved: (window.__game.save.worlds[w].mystery?.solved ?? []).includes(id) }), [worldId, gs.id]);
          if (left.solved || left.stars !== had) fail(`the game of motion: closed with the cross, the star did not stay as it was: ${JSON.stringify(left)}`);
          await startGame('to win');
          let won = false;
          const gameFrom = await g(() => window.__game?.frames?.count() ?? null).catch(() => null);
          // a press on the right target sends her there by herself, as a child's thumb does (no stick, no keys): the touch is held to the end
          const spot = await g(([k]) => { const st = window.__game[k].state(); return st ? window.__game[k].screen(st.right) : null; }, [lever]);
          if (!spot) fail(`the game of motion (${lever}): the game was gone before the touch`);
          await page.mouse.move(spot.x, spot.y); await page.mouse.down();
          try {
            const goal = await g((k) => window.__game[k].state()?.goal, lever);
            const right = await g((k) => window.__game[k].state()?.right, lever);
            if (goal !== right) fail(`the game of motion (${lever}, ${way}): a press on the right target did not send her to it (goal ${goal}, right ${right})`);
            for (let i = 0; i < 240 && !won; i++) {
              if (!(await g((k) => window.__game[k].state() !== null, lever))) won = true; else await gameSeconds(0.25);
            }
          } finally { await page.mouse.up(); }
          if (!won) fail(`the game of motion (${lever}, ${way}): the press on the target ran 60 s of the game and it did not end`);
          if (!(await gameUntil(([w, id]) => (window.__game.save.worlds[w].mystery?.solved ?? []).includes(id) && !window.__game.busy, [worldId, gs.id], REACTS * 4))) fail('the game of motion: the won star is not kept and the controls are not back');
          if (gameFrom !== null) { const st = await g((f) => window.__game.frames.since(f), gameFrom).catch(() => null); if (st?.n) console.log(`jank in the game "${lever}" of the green star: ${st.over} of ${st.n} frames over 60 ms, longest ${st.longest} ms, median ${st.median} ms`); }
          const gain = (await g(() => window.__game.save.stars)) - had;
          if (gain < 10) fail(`the game of motion: a green star won paid ${gain} stars, 10 expected`);
          played = `game "${lever}" (${way}): the cross gave her back, the star stayed; a press on the right target took her there by herself, +${gain}`;
        }
        await g(() => window.__game.mystery.day('2030-01-02'));
        if (!(await gameUntil((w) => window.__game.save.worlds[w].mystery?.day === '2030-01-02' && window.__game.mystery.unsolved().length === 5, worldId, REACTS))) fail('the mysterious stars: the next day did not bring its stars');
        const day2 = await g(() => window.__game.mystery.today.map((s) => `${s.pos.x},${s.pos.z}`));
        const same = day2.filter((p) => day1.some((s) => `${s.x},${s.z}` === p)).length;
        if (same === 5) fail('the mysterious stars: the next day they stand at the same places');
        // The cat tells of the day when nothing else sounds: the day may be set while a long line is on (the sky's `sky_edge`,
        // 8.7 s: told 7.1 s of the game later, 2026-12-16).
        if (!(await gameUntil((w) => window.__game.save.worlds[w].mystery?.told === true, worldId, REACTS * 5))) {
          fail(`the mysterious stars: the cat did not tell of the stars of the next day (${await g(() => (window.__game.speaking ? `sounding now: ${window.__game.line}` : 'nothing sounds now'))})`);
        }
        console.log(`mystery: ${places} places, 5 stars of the day, the ${star.kind} one opened "${type}"; ${far}; ${played}; closed - it stayed; solved - the stars of its colour, stored under worlds.${worldId}; the next day ${5 - same} of 5 places new`);
      } finally {
        await g(() => { window.__game.mystery.hold(); window.__game.mystery.day(null); }).catch(() => {});
        if (!ach) await g(() => window.__game.ach.release()).catch(() => {});
      }
    }
  }

  // ---- 4d. the explorer's key (PLAY-36, src/game/explore.ts): under the counters the world's points - or, while the
  // picture of a world past its final waits to be set, the picture in their place (src/game/explore-lead.ts): one of the two
  if (!late) {
    const e = await g((w) => window.__game.explore?.points(w) ?? null, worldId);
    if (e) {
      // what the game holds (the save and the finds), not what the layout says
      const held = await g((w) => {
        const ws = window.__game.save.worlds[w] ?? {}, pieces = window.__game.collect.items.filter((i) => i.kind === 'piece');
        return { waiting: window.__game.explore.waiting(), final: ws.final === true, set: ws.flags?.easel === true, found: pieces.filter((i) => i.taken).length, of: pieces.length };
      }, worldId);
      const screen = await g(() => {
        const r = document.querySelector('#explore'), c = document.querySelector('#picleft');
        return { row: r && !r.classList.contains('hidden') ? { got: +r.dataset.got, of: +r.dataset.of, on: r.querySelectorAll('i.on').length } : null,
          picture: c && !c.classList.contains('hidden') ? { found: +c.dataset.found, of: +c.dataset.of } : null };
      });
      const w = held.waiting, seen = `${JSON.stringify(screen)}, the save and the finds ${JSON.stringify(held)}, the world's points ${e.got} of ${e.of}`;
      const bad = (what) => errors.push(`explore: ${mode} ${worldId}: ${what}: ${seen}`);
      if (w) {
        if (w.world !== worldId || !held.final || held.set || w.of !== held.of || w.found.length !== held.found) bad('a picture waits that the save does not leave waiting');
        if (screen.row || !screen.picture || screen.picture.found !== held.found || screen.picture.of !== held.of) bad('the picture waits: it alone is under the counters, with its pieces');
      } else if (screen.picture || !screen.row || screen.row.got !== e.got || screen.row.of !== e.of || screen.row.on !== e.got) bad('no picture waits: the row of the points alone is under the counters, with its points');
      if (e.secrets.got !== e.secrets.of) errors.push(`explore: ${mode} ${worldId}: the pass found ${e.secrets.got} of ${e.secrets.of} secrets, the points count fewer than it found`);
      console.log(`explore: ${e.got} of ${e.of} points (secrets ${e.secrets.got}/${e.secrets.of}, sets ${e.sets.got}/${e.sets.of}, easel ${e.easel.got}/${e.easel.of}, stars ${e.mystery.got}/${e.mystery.of}); under the counters ${w ? `the picture, ${held.found} of ${held.of} pieces` : 'the row, the same'}`);
    }
  }

  // ---- 4e'. Chirika's letter by a picture (PLAY-51, src/worlds/sky/letter.ts; `__game.letter`, the sky only): her chain
  // done, the envelope by the crossing; its card shows the island's picture, «Віднесу!» takes it; while she carries it the
  // post of pictures stands at the crossing and the chip shows the picture; a mailbox of another island has no button;
  // its own one takes it: the flag up, the mark `letter_<island>` in the stored save, no envelope till tomorrow; the flag
  // seen from the middle of that island's bridge. (Its own block in the part sky until the part «episodes» of tools/worlds.mjs takes the episodes of the worlds.)
  if (!skipLate) {
    const letter = await g(() => window.__game.letter?.() ?? null);
    if (letter) {
      const where = 'the letter (PLAY-51)';
      const state = () => g(() => window.__game.letter().state());
      const s0 = await state();
      if (s0.due !== 'mills' || s0.carried !== null || s0.flags.length) fail(`${where}: with her chain done and no letter yet, today's goes to the windmills: ${JSON.stringify(s0)}`);
      await stand(letter.envelope);
      if (!(await button())) fail(`${where}: no action button by the envelope`);
      await act();
      if (!(await gameUntil(() => !!document.getElementById('letterTake'), null, REACTS))) fail(`${where}: its card did not open`);
      await gameSeconds(1); await shot('letter-card'); await checkLinks('the letter\'s card');
      const pic = await g(() => document.getElementById('letterTake').dataset.island);
      if (pic !== 'mills') fail(`${where}: the card's picture is of "${pic}"`);
      await tapOn('#letterTake').catch((e) => fail(`${where}: «Віднесу!» cannot be pressed: ${why(e)}`));
      if (!(await gameUntil(() => window.__game.letter().state().carried === 'mills', null, REACTS))) fail(`${where}: «Віднесу!» did not give her the letter: ${JSON.stringify(await state())}`);
      await stand({ x: letter.envelope.x + 1.5, z: letter.envelope.z + 1.5 });
      const s1 = await state();
      if (!s1.post || !s1.chip || s1.card) fail(`${where}: carrying it by the crossing, the post of pictures and the chip are not shown: ${JSON.stringify(s1)}`);
      await shot('letter-post');
      // another island's mailbox takes nothing: no button there
      await stand(letter.mailboxes.pier);
      if (await gameUntil(() => !document.getElementById('btnAct').classList.contains('hidden'), null, 1)) fail(`${where}: the pier's mailbox has an action button with the windmills' letter: "${await g(() => document.getElementById('btnAct').textContent)}"`);
      const s2 = await state();
      if (s2.post) fail(`${where}: the post of pictures is drawn off the castle island: ${JSON.stringify(s2)}`);
      await stand(letter.mailboxes.mills);
      if (!(await button())) fail(`${where}: no action button by the windmills' mailbox`);
      await act();
      if (!(await gameUntil(() => window.__game.letter().state().carried === null, null, REACTS))) fail(`${where}: the windmills' mailbox did not take it: ${JSON.stringify(await state())}`);
      const s3 = await state(), kept = (await stored()).worlds?.[worldId]?.marks?.letter_mills;
      if (!s3.flags.includes('mills') || s3.due !== null || !s3.days.mills) fail(`${where}: delivered, the flag is not up or another letter is due today: ${JSON.stringify(s3)}`);
      if (kept?.v !== 'delivered' || kept?.day !== s3.days.mills) errors.push(`letter: ${mode} ${worldId}: the stored mark of the windmills' letter is ${JSON.stringify(kept)}`);
      // the flag from the middle of the bridge to the windmills, looking there: its cloth on the screen, so tall at least,
      // not under the cat's bubble, and the first thing a ray from the camera to its middle meets
      await stand({ x: 45, z: 0 });
      await g(([x, z]) => { const h = window.__game.hero.root.position, yaw = Math.atan2(-(x - h.x), -(z - h.z)); window.__game.cam.yaw = yaw; window.__game.hero.heading = yaw + Math.PI; }, [letter.mailboxes.mills.x, letter.mailboxes.mills.z]);
      await gameSeconds(1.2);
      // no bubble at all, as a child looks once everything is said: hidden, the planner silent and no word of an event
      // waiting (src/core/voice.ts sayLater) - not only Chirika's line over (a slow runner, 2026-12-03, had another word
      // up then); a bubble that stays names whose it is
      if (!(await gameUntil(() => document.getElementById('bubble').classList.contains('hidden') && !window.__game.speaking && !(window.__game.waiting ?? []).length, null, 45))) {
        const up = await g(() => ({ line: window.__game.line, speaking: window.__game.speaking, waiting: window.__game.waiting ?? [], bubble: document.getElementById('bubble').textContent.trim().slice(0, 80) }));
        fail(`${where}: the bubble did not go in 45 s of game time to look at the flag: the line "${up.line}", speaking ${up.speaking}, waiting [${up.waiting.join(', ')}], its text «${up.bubble}»`);
      }
      const px = await g(([b, f]) => {
        const { THREE, camera, skyMap, scene } = window.__game, y = skyMap.ground(b.x, b.z) + f.dy, h = innerHeight;
        const mid = new THREE.Vector3(b.x + f.dx, y, b.z);
        const a = new THREE.Vector3(b.x + f.dx, y - f.h / 2, b.z).project(camera), c = new THREE.Vector3(b.x + f.dx, y + f.h / 2, b.z).project(camera);
        const on = [a, c].every((p) => Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && p.z < 1);
        const ray = new THREE.Raycaster(), from = camera.position.clone(), dir = mid.clone().sub(from).normalize();
        ray.camera = camera;      // a sprite in the scene (a star's label) reads the camera of the ray
        ray.set(from, dir);
        const hit = ray.intersectObjects(scene.children.filter((o) => o.visible && o !== window.__game.hero.root && o !== window.__game.cat.root), true)
          .find((x) => (x.object.isMesh || x.object.isInstancedMesh) && x.object.material?.visible !== false);
        const nameOf = (o) => { for (let x = o; x; x = x.parent) if (x.name) return x.name; return o.type; };
        const top = (1 - Math.max(a.y, c.y)) / 2 * h, bottom = (1 - Math.min(a.y, c.y)) / 2 * h, x = (a.x + 1) / 2 * innerWidth;
        const bub = document.getElementById('bubble'), r = bub && !bub.classList.contains('hidden') ? bub.getBoundingClientRect() : null;
        const under = !!r && x > r.left && x < r.right && top < r.bottom && bottom > r.top;
        return { on, px: Math.round(bottom - top), under, line: window.__game.line, bubble: r ? bub.textContent.trim().slice(0, 80) : '', first: hit ? `${nameOf(hit.object)}@${hit.point.distanceTo(mid).toFixed(1)}` : 'nothing' };
      }, [letter.mailboxes.mills, letter.flag]);
      await shot('letter-flag');
      if (!px.on || px.px < 12) errors.push(`letter: ${mode} ${worldId}: from the middle of the bridge the windmills' flag is ${px.on ? `${px.px} px tall, under 12` : 'off the screen'}`);
      else if (px.under) errors.push(`letter: ${mode} ${worldId}: from the middle of the bridge the windmills' flag is under the cat's bubble (the line "${px.line}", «${px.bubble}»)`);
      else if (!px.first.startsWith('white-clouds-letters@') || Number(px.first.split('@')[1]) > 1.5) errors.push(`letter: ${mode} ${worldId}: from the middle of the bridge "${px.first}" stands before the windmills' flag`);
      lateRan.push('letter');
      console.log(`letter: the envelope's card with the windmills, carried with the post of pictures and the chip, no button at the pier, delivered at the windmills: the flag up (its cloth ${px.px} px from the middle of the bridge, ${px.first} first), the mark ${JSON.stringify(kept)}, no letter more today`);
    }
  }

  // ---- 4e''. the errand of the day (src/game/errand-play.ts; `__game.errands`, every world but the first, whose scenario is
  // tools/shot.mjs): the world's finale done, today's errand is the first of its list; her talk with its asker asks it (src/game/dialogue.ts `errandBy`); the things of
  // a `collect` or `bring` lie at their place and are picked up by walking onto them; with the thing in her hands,
  // «Віддати» by the one it is for: the mark `errand_<id>` in the stored save, 10 stars, no errand more today. Then the
  // world's `bring` errand by the lever `force` (so every kind is played by some world).
  if (!skipLate) {
    const has = await g(() => !!window.__game.errands);
    if (has) {
      const where = 'the errand of the day';
      // held under ?debug until now (src/game/errand-play.ts errandHold): every piece before this step met no errand
      await g(() => window.__game.errands.release());
      const E = () => g(() => window.__game.errands.state());
      const list = await g(() => window.__game.errands.list.map((e) => ({ id: e.id, kind: e.kind })));
      const near = (p) => ({ x: p.x + 1.4, z: p.z + 1.4, look: p });
      const label = () => g(() => document.getElementById('btnAct').textContent.trim());
      const playOne = async (id, kind, tag) => {
        const s0 = await E();
        if (s0.due !== id || s0.id !== null || s0.ground || s0.carried) fail(`${where}: today's errand is not "${id}" waiting: ${JSON.stringify(s0)}`);
        const w0 = await g(() => window.__game.errands.where());
        if (!w0.asker || !w0.target) fail(`${where}: "${id}": its asker or the one it is for is not in the world: ${JSON.stringify(w0)}`);
        const stars0 = await g(() => window.__game.save.stars);
        await stand(near(w0.asker));
        if (!(await button())) fail(`${where}: "${id}": by its asker no button of talk (${JSON.stringify(await E())})`);
        await act();
        if (!(await gameUntil((i) => window.__game.errands.state().id === i, id, REACTS))) fail(`${where}: "${id}": the talk with its asker («${await label()}») did not ask it: ${JSON.stringify(await E())}`);
        await gameSeconds(1); await shot(`errand-${tag}-ask`);
        // the talk over (the asker's line said): the controls hers again
        if (!(await gameUntil(() => !window.__game.busy, null, 30))) fail(`${where}: "${id}": the talk that asked it does not end: ${JSON.stringify(await E())}`);
        if (kind !== 'carry') {
          const s1 = await E(), w1 = await g(() => window.__game.errands.where());
          if (s1.phase !== 'pick' || !s1.ground || s1.left !== w1.things.length || s1.left !== (kind === 'collect' ? 3 : 1)) fail(`${where}: "${id}": its things do not lie at their place: ${JSON.stringify(s1)} ${JSON.stringify(w1)}`);
          await stand({ x: w1.things[0].x + 2.4, z: w1.things[0].z + 2.4, look: w1.things[0] });
          await gameSeconds(2); await shot(`errand-${tag}-things`);
          for (const [k, t] of w1.things.entries()) {
            await stand(t);
            if (!(await gameUntil((n) => window.__game.errands.state().left <= n, w1.things.length - k - 1, REACTS))) fail(`${where}: "${id}": walked onto its thing ${k + 1}, it was not picked up: ${JSON.stringify(await E())}`);
          }
        }
        const s2 = await E();
        if (s2.phase !== 'carry' || !s2.carried || s2.ground) fail(`${where}: "${id}": the thing is not in her hands: ${JSON.stringify(s2)}`);
        const w2 = await g(() => window.__game.errands.where());
        await stand(near(w2.target));
        await gameSeconds(2); await shot(`errand-${tag}-carry`);
        if (!(await button()) || !(await label()).includes('Віддати')) fail(`${where}: "${id}": by the one it is for no «Віддати» (the button: «${await label()}»)`);
        await act();
        if (!(await gameUntil(() => window.__game.errands.state().id === null, null, REACTS))) fail(`${where}: "${id}": «Віддати» did not give it: ${JSON.stringify(await E())}`);
        const s3 = await E(), kept = (await stored()).worlds?.[worldId]?.marks?.[`errand_${id}`], stars = await g(() => window.__game.save.stars);
        if (s3.due !== null || s3.carried || !s3.days[id]) fail(`${where}: "${id}" given: another errand is due today or the thing stays in her hands: ${JSON.stringify(s3)}`);
        if (kept?.v !== 'done' || kept?.day !== s3.days[id]) errors.push(`errand: ${mode} ${worldId}: the stored mark of "${id}" is ${JSON.stringify(kept)}`);
        if (stars < stars0 + 10) errors.push(`errand: ${mode} ${worldId}: "${id}" given, the stars went ${stars0} -> ${stars}, not 10 more`);
        await gameSeconds(1); await shot(`errand-${tag}-done`);
        return `"${id}" (${kind}) ${stars0} -> ${stars} stars`;
      };
      const first = await playOne(list[0].id, list[0].kind, 'first');
      const bring = list.find((e) => e.kind === 'bring' && e.id !== list[0].id);
      let second = 'none';
      if (bring) {
        await g((i) => window.__game.errands.force(i), bring.id);
        second = await playOne(bring.id, bring.kind, 'bring');
      }
      // her walks to the things left prints where the ground keeps them (the forest's brook, the sea's sand): melted here, so
      // that step 4h, which finds no run of such ground near the spawn, does not meet prints it did not lay (red: 13 lay)
      if (await g(() => !!window.__game.heroPrints)) {
        // the cat still on its way to her side lays paws after the melting: melted once it has stood for a second of the game
        await g(() => { window.__catStood = null; });
        await gameUntil(() => {
          const p = window.__game.cat.root.position, t = window.__game.time, w = window.__catStood;
          if (!w || Math.hypot(p.x - w.x, p.z - w.z) >= 0.05) { window.__catStood = { x: p.x, z: p.z, t }; return false; }
          return t - w.t >= 1;
        }, null, 20);
        await g(() => window.__game.heroPrints.age(1e4));
        if (!(await gameUntil(() => window.__game.heroPrints.state().count === 0, null, 5))) errors.push(`errand: ${mode} ${worldId}: the prints of her walks did not melt`);
      }
      lateRan.push('errand');
      console.log(`errand: ${first}, then ${second}; marks kept, no errand more today`);
    }
  }

  // ---- 4f. the days of «Заповідник» (docs/worlds/world-6.md, piece 10; `__game.sapling`, `__game.trailCamera`, the
  // reserve only): what grows by real days is walked by the day's lever. Shustriachka's sapling, planted in her chain
  // (stage 1 answered): twice a day later - the next stage, its question of centimetres on the panel by it, answered and
  // written to the measures - till the little oak gives shade and she lives under it (`3:ok`). The trail camera, a deed of
  // no chain: at its table a land picked on its card; the first time its pictures are ready at once, laid out in rows
  // and «Кого було найбільше?» answered (written to «Порівняння»); the second time the camera waits a day (`set`), the
  // lever brings it (`ready`), and the pictures are laid out again. The report's `check.days`; after the reload both marks
  // stand (step 6).
  let reserveDays = null;
  if (!skipLate) {
    const levers = await g(() => (window.__game.sapling && window.__game.trailCamera ? { at: window.__game.sapling.at, under: window.__game.sapling.under, table: window.__game.trailCamera.table, away: window.__game.reserveMap?.spawn ?? null } : null));
    if (levers) {
      reserveDays = { sapling: null, camera: null };
      const tasksOf = (k) => g((k) => window.__game.save.skills[k]?.tasks ?? 0, k);
      const away = levers.away ?? { x: 0, z: 0 };
      // ---- the sapling ----
      {
        const where = 'the sapling\'s days (piece 10)';
        const state = () => g(() => window.__game.sapling.state());
        const s0 = await state();
        if (!s0 || s0.stage !== 1 || !s0.answered) fail(`${where}: with Shustriachka's chain done the sapling is not planted and answered: ${JSON.stringify(s0)}`);
        const m0 = await tasksOf('measure');
        const stages = [];
        for (let stage = 2; stage <= 3; stage++) {
          await stand(away);
          await g(() => window.__game.sapling.nextDay());
          const s = await state();
          if (s?.stage !== stage || s.answered) fail(`${where}: a day later the sapling is not at stage ${stage} with its question waiting: ${JSON.stringify(s)}`);
          await stand(levers.at);
          if (!(await comesClosingCards(() => !document.getElementById('task').classList.contains('hidden'), null, REACTS, where))) fail(`${where}: by the sapling of stage ${stage} its question did not open: ${JSON.stringify(await state())}`);
          await gameSeconds(0.5); await shot(`reserve-sapling-${stage}`);
          if (!(await g(() => window.__game.cheat()))) fail(`${where}: the question of stage ${stage} cannot be answered through the door`);
          if (!(await comesClosingCards((n) => { const x = window.__game.sapling.state(); return x?.stage === n && x.answered; }, stage, REACTS, where))) fail(`${where}: the question of stage ${stage} answered, the stage is not: ${JSON.stringify(await state())}`);
          stages.push(stage);
        }
        const m1 = await tasksOf('measure'), home = await g(() => window.__game.sapling.home());
        const kept = (await stored()).worlds?.[worldId]?.marks?.sapling ?? null;
        const under = Math.hypot(home.x - levers.under.x, home.z - levers.under.z) < 0.5;
        reserveDays.sapling = { stages, measures: m1 - m0, mark: kept?.v ?? null, under };
        if (m1 - m0 !== 2) errors.push(`days: ${mode} ${worldId}: ${where}: the measures took ${m1 - m0} task(s) for its two stages, 2 expected`);
        if (kept?.v !== '3:ok') errors.push(`days: ${mode} ${worldId}: ${where}: the stored mark is ${JSON.stringify(kept)}, "3:ok" expected`);
        if (!under) errors.push(`days: ${mode} ${worldId}: ${where}: the oak gives shade, Shustriachka stands at ${JSON.stringify(home)}, not under it at ${JSON.stringify(levers.under)}`);
        await stand({ x: levers.at.x + 3, z: levers.at.z + 3 });
        await gameSeconds(0.5); await shot('reserve-sapling-oak');
        console.log(`days: the sapling - stages ${stages.join(', ')} a day later each, their questions answered (the measures +${m1 - m0}); the mark "${kept?.v}", Shustriachka ${under ? 'under the oak' : 'not under the oak'}`);
      }
      // ---- the trail camera ----
      {
        const where = 'the trail camera\'s days (piece 10)';
        const state = () => g(() => window.__game.trailCamera.state());
        const c0 = await tasksOf('compare');
        // its pictures laid out to the answer through the walkthrough's own move (`step`): every picture into its row, then the answer
        const lay = async (what) => {
          if (!(await comesClosingCards(() => window.__game.trailCamera.stage() !== null, null, REACTS, where))) fail(`${where}: ${what}: its pictures did not open: ${JSON.stringify(await state())}`);
          await gameSeconds(0.5); await shot(`reserve-camera-${what}`);
          for (let n = 0; n < 40 && (await g(() => window.__game.trailCamera.stage() !== null)); n++) {
            await g(() => window.__game.trailCamera.step());
            await gameSeconds(0.3);
          }
          if (!(await comesClosingCards(() => window.__game.trailCamera.state()?.phase === 'seen', null, REACTS, where))) fail(`${where}: ${what}: its pictures laid out and answered, the camera is not "seen": ${JSON.stringify(await state())}`);
        };
        // at the table: its card of the lands, `land` picked
        const pick = async (land, what) => {
          await stand(away); await stand(levers.table);
          if (!(await button())) fail(`${where}: ${what}: no action button at the table`);
          await act();
          if (!(await comesClosingCards(() => !!document.getElementById('camLands') && !document.getElementById('camLands').classList.contains('hidden'), null, REACTS, where))) fail(`${where}: ${what}: the card of the lands did not open`);
          await gameSeconds(0.5); await shot(`reserve-camera-lands-${what}`);
          await tapOn(`#camLand_${land}`).catch((e) => fail(`${where}: ${what}: the land "${land}" cannot be picked: ${why(e)}`));
        };
        await pick('forest', 'first');
        await lay('first');
        const s1 = await state();
        await pick('polar', 'second');
        if (!(await comesClosingCards(() => window.__game.trailCamera.state()?.phase === 'set', null, REACTS, where))) fail(`${where}: the second time the camera does not wait a day: ${JSON.stringify(await state())}`);
        if (await g(() => window.__game.trailCamera.stage() !== null)) fail(`${where}: the second time its pictures opened the same day`);
        await stand(away);
        await g(() => window.__game.trailCamera.nextDay());
        if ((await state())?.phase !== 'ready') fail(`${where}: a day later its pictures are not ready: ${JSON.stringify(await state())}`);
        await stand(levers.table);
        if (!(await button())) fail(`${where}: the pictures ready, no action button at the table`);
        await act();
        await lay('second');
        const c1 = await tasksOf('compare'), kept = (await stored()).worlds?.[worldId]?.marks?.camera ?? null;
        reserveDays.camera = { lands: [s1?.land ?? null, kept?.v?.split(':')[0] ?? null], compares: c1 - c0, mark: kept?.v ?? null };
        if (c1 - c0 !== 2) errors.push(`days: ${mode} ${worldId}: ${where}: «Порівняння» took ${c1 - c0} task(s) for its two rounds, 2 expected`);
        if (kept?.v !== 'polar:seen') errors.push(`days: ${mode} ${worldId}: ${where}: the stored mark is ${JSON.stringify(kept)}, "polar:seen" expected`);
        console.log(`days: the trail camera - the forest's pictures at once, the polar land's a day later; laid out and answered both times («Порівняння» +${c1 - c0}); the mark "${kept?.v}"`);
      }
      lateRan.push('days');
    }
  }

  // ---- 4g. the way in from «Моя галявина» (docs/worlds/world-6.md, the condition of publishing; the reserve only,
  // `__game.reserveMap`): its wicket «Додому» takes her to the glade, in front of the glade's wicket to the reserve; that
  // one has no button until the Sky Islands are done, and one once they are; pressed, it takes her back here. The
  // report's `check.entry`.
  let reserveEntry = null;
  if (!skipLate) {
    const map = await g(() => window.__game.reserveMap ?? null);
    if (map?.wicket?.to === 'glade') {
      const where = 'the way in from the glade (piece 10)';
      reserveEntry = { home: false, glade: false, closed: false, open: false, back: false };
      const skyWas = await g(() => window.__game.save.worlds.sky?.final ?? null);
      const setSky = (v) => g((v) => { const w = window.__game.save.worlds; w.sky ??= { quests: {}, final: false, starsTaken: [], flags: {}, pos: null }; w.sky.final = v; }, v);
      try {
        // the glade puts up its wicket to the reserve only when the Sky Islands are done (src/worlds/glade/layout.ts reserveWicketStands): so they are, while she comes
        await setSky(true);
        await stand(map.wicket);
        if (!(await button())) fail(`${where}: no action button at the wicket home`);
        reserveEntry.home = true;
        await act();
        if (!(await comesClosingCards(() => window.__game.world === 'glade' && !window.__game.transitioning && !window.__game.busy, null, 90, where))) fail(`${where}: the wicket home did not take her to the glade: ${JSON.stringify(await g(() => ({ world: window.__game.world, transitioning: window.__game.transitioning })))}`);
        const w = await g(() => window.__game.reserveWicket ?? null);
        if (!w?.built) fail(`${where}: the Sky Islands are done and the glade has no wicket to the reserve: ${JSON.stringify(w)}`);
        const at = await g(() => ({ x: window.__game.hero.root.position.x, z: window.__game.hero.root.position.z }));
        reserveEntry.glade = Math.hypot(at.x - w.x, at.z - w.z) < 4;
        if (!reserveEntry.glade) errors.push(`entry: ${mode} ${worldId}: ${where}: back on the glade she stands at ${JSON.stringify(at)}, not in front of its wicket to the reserve at ${w.x}, ${w.z}`);
        await gameSeconds(1); await shot('reserve-entry-glade');
        await setSky(false);
        await stand(w);
        reserveEntry.closed = !(await gameUntil(() => !document.getElementById('btnAct').classList.contains('hidden'), null, 1.5));
        if (!reserveEntry.closed) errors.push(`entry: ${mode} ${worldId}: ${where}: the wicket to the reserve has a button «${await g(() => document.getElementById('btnAct').textContent)}» before the Sky Islands are done`);
        await setSky(true);
        reserveEntry.open = await button();
        if (!reserveEntry.open) fail(`${where}: the Sky Islands done, the glade's wicket to the reserve has no button`);
        await act();
        if (!(await comesClosingCards((id) => window.__game.world === id && !window.__game.transitioning && !window.__game.busy, worldId, 90, where))) fail(`${where}: the glade's wicket did not take her back: ${JSON.stringify(await g(() => ({ world: window.__game.world, transitioning: window.__game.transitioning })))}`);
        reserveEntry.back = true;
        console.log(`entry: the wicket home took her to the glade, in front of its wicket to the reserve; closed before the Sky Islands are done, open once they are; through it back to «${worldId}»`);
        lateRan.push('entry');
      } finally {
        await g((v) => { const s = window.__game.save.worlds.sky; if (v === null) { if (s) s.final = false; } else if (s) s.final = v; }, skyWas).catch(() => {});
      }
    }
  }

  // ---- 4h. her footprints (src/game/hero-prints.ts; the customer's «ок, делаем» of 2026-12-07, point 2): on a ground of
  // the world that keeps them (WorldGround.print - snow, sand, mud) a straight run of some metres leaves a print at each
  // step, the feet one after the other, a stride apart, in what lies there, the mesh shown; aged by the lever they melt
  // away and the mesh is hidden. A world that keeps none (the sky, the glade) has none after all its walking.
  {
    const prints = await g(() => (window.__game.heroPrints ? window.__game.heroPrints.state() : null));
    if (prints) {
      const where = 'her footprints';
      // a straight run of RUN m that is all such ground, the nearest to the spawn found on rings round it
      const RUN = 7;
      // the cat keeps 0.9 m to her side (src/game/companion.ts): a run whose cat's line is such ground too is looked for
      // first, then hers alone (a narrow bank) - and then the cat's paws are not asked for
      const run = await g((run) => {
        const p = window.__game.heroPrints, s = window.__game.hero.root.position;
        for (const both of [true, false]) {
          for (let r = 0; r <= 60; r += 3) {
            for (let a = 0; a < 16; a++) {
              const x = s.x + Math.sin((a / 16) * Math.PI * 2) * r, z = s.z + Math.cos((a / 16) * Math.PI * 2) * r;
              for (let d = 0; d < 8; d++) {
                const yaw = (d / 8) * Math.PI * 2, dx = Math.sin(yaw), dz = Math.cos(yaw);
                let ok = true;
                for (let t = -1; t <= run + 1 && ok; t += 0.5) {
                  ok = !!p.ground(x + dx * t, z + dz * t);
                  for (const side of both ? [0.75, 0.9, 1.05] : []) ok &&= !!p.ground(x + dx * t + dz * side, z + dz * t - dx * side);
                }
                if (ok) return { x, z, yaw, ground: p.ground(x, z), cat: both };
              }
            }
          }
        }
        return null;
      }, RUN);
      if (!run) {
        const left = await g(() => window.__game.heroPrints.state());
        if (left.count || left.shown) errors.push(`prints: ${mode} ${worldId}: no ground of the world keeps a print, yet ${left.count} lie and the mesh is ${left.shown ? 'shown' : 'hidden'}`);
        const keeps = await g(() => window.__game.heroPrints.keeps());
        console.log(keeps ? `prints: «${worldId}» keeps prints, but no straight run of ${RUN} m of such ground near the spawn: not walked here (the unit tests hold its grounds)`
          : `prints: «${worldId}» keeps no print: none laid, the mesh not drawn`);
      } else {
        await g(() => window.__game.heroPrints.age(1e4));
        await stand(run);
        await g((yaw) => { const h = window.__game.hero; h.heading = yaw; h.root.rotation.y = yaw; window.__game.cam.yaw = yaw + Math.PI; }, run.yaw);
        // the cat set at its place beside her (src/game/companion.ts): a teleport moves her alone, and on a slow runner the cat
        // was still on its way from afar, or held at a task's place, when she set off (red gate, 50 m off her prints)
        await g(() => { const x = window.__game, h = x.hero, hp = h.root.position, c = x.cat.root.position;
          const cx = hp.x + Math.cos(h.heading) * 0.9 - Math.sin(h.heading) * 0.6, cz = hp.z - Math.sin(h.heading) * 0.9 - Math.cos(h.heading) * 0.6;
          c.set(cx, hp.y, cz); });   // its height the follow sets on the next frame
        await gameSeconds(0.5);
        const from = await g(() => ({ x: window.__game.hero.root.position.x, z: window.__game.hero.root.position.z }));
        // its paws are asked for only when it went with her: beside her as she sets off and not held at a task's place
        const catWith = await g(() => { const x = window.__game, h = x.hero.root.position, c = x.cat.root.position;
          return { held: !!x.camTask, off: +Math.hypot(c.x - h.x, c.z - h.z).toFixed(2) }; });
        // the cat's way, sampled each frame: a world may hold it at a task's place (camTask.catAt) - its paws by what it went
        await g(() => { const c = window.__game.cat.root.position; window.__catWay = { at: { x: c.x, z: c.z }, went: 0, onWay: 0, frames: 0, lifted: 0, maxLift: 0, jumps: 0, off: 0 };
          const tick = () => { const w = window.__catWay; if (!w) return; const x = window.__game, p = x.cat.root.position, step = Math.hypot(p.x - w.at.x, p.z - w.at.z), lift = p.y - x.heroPrints.height(p.x, p.z);
            w.went += step; w.at = { x: p.x, z: p.z }; w.frames++; if (lift >= 0.05) w.lifted++; w.maxLift = Math.max(w.maxLift, lift); if (step >= 2) w.jumps++; if (!x.heroPrints.ground(p.x, p.z)) w.off++; else if (lift < 0.05 && step < 2) w.onWay += step;
            requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
        await page.keyboard.down('KeyW');
        try {
          await gameUntil((f) => Math.hypot(window.__game.hero.root.position.x - f.x, window.__game.hero.root.position.z - f.z) > 5, from, 6);
        } finally { await page.keyboard.up('KeyW'); }
        await gameSeconds(0.6);
        const catWay = await g(() => { const w = window.__catWay; window.__catWay = null; return w; });
        // the way it went on such ground, on its feet: a cat held at a task's place comes up to her over other ground
        const catWent = +(catWay?.onWay ?? 0).toFixed(2);
        const catHow = catWay ? `${catWay.went.toFixed(2)} m in all, ${catWay.frames} frames: lifted ${catWay.lifted} (up to ${catWay.maxLift.toFixed(3)} m), jumps ${catWay.jumps}, off such ground ${catWay.off}` : 'not sampled';
        const st = await g(() => window.__game.heroPrints.state());
        const went = await g((f) => +Math.hypot(window.__game.hero.root.position.x - f.x, window.__game.hero.root.position.z - f.z).toFixed(2), from);
        const laid = st.prints.filter((p) => p.who === 'hero').sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z));
        const gaps = laid.slice(1).map((p, i) => +Math.hypot(p.x - laid[i].x, p.z - laid[i].z).toFixed(2));
        const sides = laid.map((p) => p.side).join('');
        const problems = [];
        if (laid.length < 3) problems.push(`${laid.length} print(s) after ${went} m`);
        if (/00|11/.test(sides)) problems.push(`the feet ${sides} - one foot twice in a row`);
        if (gaps.some((d) => d < 0.3 || d > 2.4)) problems.push(`prints ${gaps.join(', ')} m apart, a stride is 0.3-2.4 m`);
        if (laid.some((p) => p.ground !== run.ground)) problems.push(`prints in ${[...new Set(laid.map((p) => p.ground))].join(', ')}, the ground is ${run.ground}`);
        // the cat's paws beside hers (the customer's «и добавить следы кота», 2026-12-12)
        const paws = st.prints.filter((p) => p.who === 'cat');
        const pawSides = paws.map((p) => p.side).join('');
        const nearest = paws.length && laid.length ? Math.min(...paws.map((c) => Math.min(...laid.map((h) => Math.hypot(c.x - h.x, c.z - h.z))))) : Infinity;
        // a paw each CAT_STRIDE (0.24 m) of the cat's way on such ground: at least half of that, the way it went measured
        const pawsDue = Math.floor(catWent / 0.24 / 2);
        const catAsked = run.cat && catWent >= 3 && !catWith.held && catWith.off < 3;
        if (catAsked) {
          if (paws.length < pawsDue) problems.push(`${paws.length} paw print(s) of the cat for its ${catWent} m beside her ${laid.length} (${catHow})`);
          else if (nearest > 2) problems.push(`the cat's paws ${nearest.toFixed(2)} m from her prints at the nearest`);
        }
        if (!st.shown || !st.inScene) problems.push(`the mesh is ${st.inScene ? '' : 'not in the scene and '}${st.shown ? 'shown' : 'hidden'}`);
        // look back along them, from the side
        await g((yaw) => { const c = window.__game.cam; c.yaw = yaw - 0.6; }, run.yaw);
        await gameSeconds(0.8); await shot('prints');
        await g(() => window.__game.heroPrints.age(120));
        await gameSeconds(0.2);
        // the old ones only: the cat still coming up to her may lay a fresh paw after the lever
        const after = await g(() => window.__game.heroPrints.state());
        const stale = after.prints.filter((p) => p.age >= 100);
        if (stale.length) problems.push(`aged 120 s, ${stale.length} still lie`);
        if (!after.count && after.shown) problems.push('aged 120 s, none lies, yet the mesh is shown');
        if (problems.length) errors.push(`prints: ${mode} ${worldId}: walking ${went} m on ${run.ground} at ${run.x.toFixed(1)}, ${run.z.toFixed(1)}: ${problems.join('; ')}`);
        console.log(`prints: «${worldId}» on ${run.ground}: ${went} m - ${laid.length} prints, the feet ${sides}, ${gaps.join(', ')} m apart; the cat went ${catWent} m on it (${catHow}): ${catAsked ? `${paws.length} paws (${pawSides}), ${nearest.toFixed(2)} m from hers` : `not asked (${!run.cat ? 'its line off such ground' : catWith.held ? 'held at a task\'s place' : catWith.off >= 3 ? `${catWith.off} m from her as she set off` : 'under 3 m on such ground'}): ${paws.length} paws`}; melted away in 120 s`);
      }
    }
  }

  // ---- 5. the end: everything is done, each mark is in the stored save under the id of its item ----
  const last = await seen();
  await shot('20-done');
  for (const p of descriptionProblems(last)) errors.push(`description: ${mode} ${worldId}: at the end: ${p}`);
  for (const p of marksProblems(last.items, (await stored()).worlds?.[worldId] ?? null)) errors.push(`description: ${mode} ${worldId}: at the end: ${p}`);
  const chains = last.items.filter((i) => i.kind === 'chain'), chainsDone = chains.filter((i) => i.done).length;
  // every step declared as played in the world was met as one (a step played as a card, or by another way, was not)
  if (!late) {
    const unmet = unmetWorldSteps(last.items, metWorld);
    if (unmet.length) errors.push(`world task: ${mode} ${worldId}: steps declared as tasks in the world that the pass never met as one: ${unmet.map((k) => { const [id, n] = k.split(' '); return `"${id}" step ${Number(n) + 1}`; }).join(', ')}`);
    console.log(`tasks in the world: ${metWorld.length ? metWorld.join(', ') : 'none'} of the declared ${chains.flatMap((i) => (i.inWorld ?? []).map((k) => `${i.id} ${k}`)).join(', ') || 'none'}`);
  }
  // the book: one part per character, lit for every chain done, the stars of the save
  if (!late) {
  await tapOn('#btnBook').catch((e) => fail(`the book cannot be opened: ${why(e)}`));
  await page.waitForFunction(() => !document.querySelector('#book').classList.contains('hidden'), null, { timeout: T(15000) }).catch(() => fail('the book did not open')); /* clock: input-event */
  await shot('30-book'); await checkLinks('collection book');
  {
    const b = await g(() => {
      const parts = [...document.querySelectorAll('#shards .shard')];
      return { parts: parts.length, got: parts.filter((e) => e.classList.contains('got')).length, stars: window.__game.save.stars, stats: document.querySelector('#colStats')?.textContent ?? '' };
    });
    const left = bookProblems(b, chains.length, chainsDone);
    if (left.length) errors.push(`book: ${mode} ${worldId}: ${left.join('; ')}`);
    else console.log(`book: ${b.got} of ${b.parts} parts, ${b.stars} stars`);
  }
  await closeBook().catch((e) => fail(`the book cannot be closed: ${why(e)}`));
  }
  // the checks every world shares: the voice, the planner of spoken lines, the frame counter
  let voiceUsed;
  {
    const frames = await starsKept(`by the end of the world "${worldId}"`);
    if (!frames) errors.push(`stars: ${mode}: the watch of the stars saw no frame`);
    const voice = await g(VOICE_NOW);
    console.log(`voice: ${voice.clips} clips sounded, lines left to the synthesizer: ${voice.synth.length ? voice.synth.join(' ') : 'none'}; clips not started at once: ${voice.trouble.length ? voice.trouble.join(', ') : 'none'}`);
    voiceUsed = await checkVoice('at the end');
    console.log(`lines turned away by the planner: ${voice.dropped.join(' ') || 'none'}`);
    console.log(laterLine(voice.later));
    await laterNote('the checks after the last item');
    // the jank of the whole pass of the world (src/game/frame-times.ts, «без рывков»): printed only
    const st = await g(() => window.__game?.frames?.since(0) ?? null).catch(() => null);
    // the warm-ups of the worlds drawn (src/core/warm.ts): what each cost, behind the start screen or the closed frame
    const w = await g(() => window.__game?.warm?.done() ?? []).catch(() => []);
    if (w.length) console.log(`warm-ups of the worlds drawn: ${w.map((m) => `${m.ms} ms (${m.shown} hidden shown, ${m.unculled} drawn uncut, programs ${m.programs[0]} -> ${m.programs[1]})`).join(', ')}`);
    if (st?.n) console.log(`jank in the world "${worldId}": ${st.over} of ${st.n} frames over 60 ms (the last ${st.n} of the page), longest ${st.longest} ms, median ${st.median} ms${st.median > 60 ? ' (slow machine: its median is over 60 ms, the count says nothing of jank)' : ''}`);
    // the sounds of nature (src/core/nature.ts): what each place made, by a worker, in how long and how big - printed;
    // a place made on the page's own thread (no worker in a browser) is an error: it would take a frame
    const nat = await g(() => window.__game?.nature?.() ?? null).catch(() => null);
    if (nat) {
      console.log(`nature: ${nat.made.map((m) => `${m.place} ${m.ms} ms ${m.inWorker ? 'in a worker' : 'ON THE PAGE'}, ${m.mb} MB`).join('; ') || 'nothing made'}; playing ${nat.place ?? 'none'} (${nat.ready ? `${nat.beds} beds, ${nat.calls} calls, ${nat.played} played` : 'not ready'})`);
      for (const m of nat.made) if (!m.inWorker) errors.push(`nature: the sounds of "${m.place}" were made on the page's own thread, not in a worker`);
    }
    errors.push(...voiceProblems({ ...voice, laterBy: lostBy }));
    // a character's own request after its chain (CharacterDef.after: Tyanuchka's ask for Zheleyka) is heard, even though
    // the walkthrough runs on at once as a quick child does: the game keeps it owed (src/game/dialogue.ts), never lost
    // (the late steps alone start from the world done: the chains were played, and heard, by the part of the world)
    if (voice.clips > 0 && !late) {
      const unheard = await g(() => (window.__game.npcs ?? [])
        .filter((n) => n.def.after && (window.__game.save.worlds[window.__game.world]?.quests?.[n.def.id] ?? 0) >= n.def.steps.length)
        .map((n) => n.def.after)
        // a world's own clip is counted under its folder (voice/<world>/<line>: "sweet/tyanuchka_pet_ask")
        .filter((k) => !Object.entries(window.__starts ?? {}).some(([c, n]) => n > 0 && (c === k || c.endsWith(`/${k}`)))));
      if (unheard.length) errors.push(`the request of a character after its chain was never heard: ${unheard.join(' ')}`);
    }
    const counter = await page.textContent('#fps').catch(() => null);
    if (!/^\d+ fps · q[0-2] · \d+k tris · \d+ calls · voice \d+( \(\d+ not started, \d+ synth\))?$/.test(counter ?? '')) errors.push(`with ?debug the frame counter does not show the frames: "${counter}"`);
    console.log('task types seen:', [...seenTypes].join(' '));
  }

  // ---- 5a. the time of day (src/game/daytime.ts): the morning and the evening where she stands, then noon again ----
  if (!skipLate) {
    const hours = await hoursOfDay({ g, shot, gameSeconds }, `${mode} ${worldId}`);
    errors.push(...hours.problems);
    if (hours.line) console.log(hours.line);
    lateRan.push('hours');
  }

  // a place to sit up high (src/game/perch.ts; the customer's word of 2026-12-08 «Сидение так — годится»): a world that
  // names one (`__game.perchAt`, a roof of its own) has her put over it to land on it, the button «Посидіти»,
  // a press - she sits (the clip Sit), a picture; then a move - she gets up and walks off; a picture
  let perch = null;
  const perchAt = skipLate ? null : await g(() => window.__game.perchAt ?? null);
  if (perchAt) {
    perch = { button: null, sat: false, up: false, moved: 0 };
    await g(({ x, z, y }) => { __game.teleport(x, z); __game.hero.root.position.y = y + 1.2; }, perchAt);
    // landed first: the button of the frame before (where she stood) would be pressed in the air
    await gameSeconds(1);
    perch.button = await gameUntil(() => { const b = document.getElementById('btnAct'); return !b.classList.contains('hidden') && b.textContent.includes('🪑'); }, null, 8)
      ? await g(() => document.getElementById('btnAct').textContent) : null;
    if (perch.button) {
      // what came after the press, a look every 0.25 s of game time (printed when she did not sit)
      await g(() => {
        const G = window.__game, log = window.__perchLog = [];
        let next = G.time;
        const look = () => { if (window.__perchLog !== log) return; if (G.time >= next && log.length < 16) { next = G.time + 0.25; const h = G.hero.root.position; log.push(`${G.hero.playing}${G.busy ? ' busy' : ''}${G.auto ? ' auto' : ''} ${h.x.toFixed(1)},${h.y.toFixed(2)},${h.z.toFixed(1)} [${document.getElementById('btnAct').textContent}]`); } requestAnimationFrame(look); };
        look();
      });
      await act();
      perch.sat = await gameUntil(() => window.__game.hero.playing === 'Sit', null, 8);
      if (!perch.sat) perch.after = await g(() => window.__perchLog.join(' / '));
      await g(() => { window.__perchLog = null; });
      if (perch.sat) await shot('perch-sit');
      const from = await g(() => ({ x: window.__game.hero.root.position.x, z: window.__game.hero.root.position.z }));
      await page.keyboard.down('KeyW');
      try {
        perch.up = await gameUntil((f) => { const h = window.__game.hero; return !/^Sit/.test(h.playing) && Math.hypot(h.root.position.x - f.x, h.root.position.z - f.z) > 0.5; }, from, 10);
      } finally { await page.keyboard.up('KeyW'); }
      perch.moved = await g((f) => +Math.hypot(window.__game.hero.root.position.x - f.x, window.__game.hero.root.position.z - f.z).toFixed(2), from);
      await shot('perch-up');
    }
    console.log(`a place to sit: the button ${perch.button === null ? 'did not come' : `"${perch.button}"`}, ${perch.sat ? 'she sat' : 'she did not sit'}, ${perch.up ? `got up and walked ${perch.moved} m` : 'did not get up and walk'}`);
    // every world that names one: a place to sit that does not seat her is a failure (the forest's pass reads it too)
    lateRan.push('perch');
    if (perch.button === null || !perch.sat || !perch.up) errors.push(`a place to sit: ${mode} ${worldId}: the button ${perch.button === null ? 'did not come' : 'came'}, she ${perch.sat ? 'sat' : 'did not sit'}, ${perch.up ? 'got up and walked' : 'did not get up and walk'}${perch.after ? `; after the press: ${perch.after}` : ''}`);
  }

  // what the world itself reports of its pass (`__game.worldCheck`, e.g. the forest's maze), for its own pass tool -
  // read before the rounds to the hub: entered again, the world is built anew and its counts start from nothing
  const worldCheck = (await g(() => window.__game.worldCheck?.() ?? null)) ?? (reserveDays || reserveEntry ? {} : null);
  if (worldCheck && perch) worldCheck.perch = perch;
  if (worldCheck && reserveDays) worldCheck.days = reserveDays;
  if (worldCheck && reserveEntry) worldCheck.entry = reserveEntry;

  // ---- 5b. rounds to the hub and back: what the world and the hub take up is freed as they are left (TECH-15) ----
  if (!skipLate) {
    const rows = [];
    const go = async (w) => {
      // travel settles once the frame is open again (true: in the world asked for)
      if ((await g((w) => window.__game.travel(w), w)) !== true) fail(`rounds: the change of world to "${w}" was refused`);
      // the hub's tour on its first entry, a scene: skipped - only what stays is counted here
      const free = await gameUntil(() => { const x = window.__game; if (x.story?.active) x.story.skip?.(); if (x.flyoverPlayer?.active) x.flyoverPlayer.skip(); return !x.busy && !x.story?.active && !x.flyoverPlayer?.active; }, null, 60);
      if (!free) fail(`rounds: in "${w}" the game holds the controls for 60 s of game time after the change of world`);
      await gameSeconds(1);
    };
    for (let r = 1; r <= TRAVEL_ROUNDS; r++) {
      await go('hub'); await go(worldId);
      rows.push(await g(() => ({ geometries: window.__game.renderer.info.memory.geometries, textures: window.__game.renderer.info.memory.textures, pet: window.__game.scene.children.some((o) => o.name?.startsWith('pet:')) })));
    }
    const left = travelProblems(rows);
    if (left.length) errors.push(...left.map((x) => `rounds: ${mode} ${worldId}: ${x}`));
    lateRan.push('rounds');
    console.log(`rounds: ${TRAVEL_ROUNDS} times to the hub and back, in the world after each: ${rows.map((r) => `${r.geometries}g/${r.textures}t`).join(', ')}; a pet after her: ${rows.at(-1).pet ? 'yes' : 'no'}`);
  }

  // ---- 5c. the seasons (playSeasons above), unless a part of its own plays them ----
  if (!seasonsApart) await playSeasons();

  // the labels of its tasks on a canvas, in the game's font (tools/canvas-text.mjs) - before the reload resets the count
  await checkCanvasText(g, errors, `${mode} ${worldId}`);

  // the clips the pass heard start (by their names, `<world>/<key>@<voice>`), before the reload resets the count: the
  // world's caller holds them to its lines (tools/reserve-grey.mjs heardProblems)
  const heard = await g(() => Object.keys(window.__starts ?? {}).filter((k) => window.__starts[k] > 0).sort());
  // ---- 6. a reload: "done" is read from the save; the progress is the world's own, under worlds.<id> ----
  const before = { stars: await g(() => window.__game.save.stars), part: await partNow() };
  await page.reload(); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
  await shows('after a reload');
  {
    const s1 = await stored(), again = await seen();
    const left = reloadProblems(s1, worldId, before.part, kept, before.stars);
    for (const p of descriptionProblems(again)) left.push(p);
    if (Array.isArray(again.items)) {
      // the optional ones (the easel) were never done by this pass: not lost by the reload
      const lost = again.items.filter((i) => !i.done && !OPTIONAL_KINDS.includes(i.kind)).map((i) => i.id);
      if (lost.length) left.push(`these items are not done any more: ${lost.join(', ')} - their marks are not in the save`);
      const on = again.items.filter((i) => i.active).map((i) => i.id);
      if (on.length) left.push(`these items are on before "play": ${on.join(', ')}`);
      left.push(...marksProblems(again.items, s1.worlds?.[worldId] ?? null));
    }
    // the reserve's days (step 4f): the oak and the camera's last pictures stand in the stored save
    if (reserveDays) {
      const m = s1.worlds?.[worldId]?.marks ?? {};
      const held = before.part?.marks?.sapling;      // across midnight the reload brings the day's growth
      if (m.sapling?.v !== reserveDays.sapling?.mark && !(held?.v === reserveDays.sapling?.mark && saplingGrew(held, m.sapling))) left.push(`the sapling's mark is ${JSON.stringify(m.sapling ?? null)}, "${reserveDays.sapling?.mark}" before the reload`);
      if (m.camera?.v !== reserveDays.camera?.mark) left.push(`the trail camera's mark is ${JSON.stringify(m.camera ?? null)}, "${reserveDays.camera?.mark}" before the reload`);
    }
    if (left.length) errors.push(`reload: ${mode} ${worldId}: ${left.join('; ')}`);
    else console.log(`reload: worlds.${worldId} ${JSON.stringify(s1.worlds[worldId].quests)}, every item still done, ${Object.keys(kept).map((id) => `worlds.${id}`).join(', ') || 'no other world'} as it was, ${s1.stars} stars`);
  }

  await shot('40-start-again');
  // "start again": the save of a new player, every world of it cleared
  {
    const had = await stored();
    // since 2026-12-20 (the customer: a child could press it there) the start screen has no "start again": the game is
    // started again by «Скинути прогрес» of the parents' section, behind its gate and a second tap
    if (await visible('#restart')) fail('start again: the start screen still has a "start again" button');
    await page.click('#play');
    await passPrologue(page, T);
    if (!(await gameUntil(() => document.querySelector('#start')?.classList.contains('hidden') && !document.querySelector('#btnBook')?.classList.contains('hidden'), null, OPENS))) fail(`start again: the game did not start in ${OPENS} s of game time after "play"`);
    await g(() => { if (window.__game.story?.active) window.__game.story.skip?.(); });
    // an achievement's scene comes up after "play" now and then and lies over the book's button (CI 50606955214, forest):
    // the later ones held, one already up ended by its button (a card of the world's own: closed)
    await g(() => window.__game.ach.hold());
    if (await fanfareUp('start again')) await tapOn('#fanfareOk');
    await tapOn('#btnBook');
    await tapOn('#btnParents');
    const q = await page.textContent('#gateQ'), m = /(\d+) × (\d+)/.exec(q ?? '');
    if (!m) fail(`start again: no multiplication in the gate of the parents' section: "${q}"`);
    await page.fill('#gateA', String(Number(m[1]) * Number(m[2])));
    if (!(await visible('#pBody'))) fail('start again: the answer did not open the parents\' section');
    const reset = await g(() => ['#pResetLow', '#pReset'].find((s) => { const b = document.querySelector(s); return !!b && b.offsetWidth > 0 && b.offsetHeight > 0; }) ?? null);
    if (!reset) fail('start again: the parents\' section shows no "reset progress" button');
    const words = await page.textContent(reset);
    await tapOn(reset);
    if ((await page.textContent(reset)) === words) fail('start again: the first tap of "reset progress" did not ask to be sure');
    await Promise.all([page.waitForEvent('load', { timeout: T(90000) }), tapOn(reset)]).catch((e) => fail(`start again: the second tap of "reset progress" did not reload the game: ${why(e)}`)); /* clock: page-load */
    await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
    const left = restartProblems(await stored(), await visible('#restart'));
    if (left.length) fail(`start again: after the reload the old progress is back: ${left.join(', ')}`);
    console.log(`start again: ${had.stars} stars and worlds ${Object.keys(had.worlds ?? {}).join(', ')} cleared, the start screen of a new player`);
  }
  // an item the pass never did itself was done by the game on the way (another item brought it): said, not hidden
  const onTheWay = last.items.filter((i) => !did.includes(i.id)).map((i) => i.id);
  if (late) console.log(`world "${worldId}": started done (${last.items.length} items of its description), the late steps played: ${lateRan.join(', ') || 'none'}; ${((Date.now() - started) / 1000).toFixed(0)}s`); /* clock: log-time */
  else console.log(`world "${worldId}": ${last.items.length} items of its description done in the order ${did.join(', ')}${onTheWay.length ? ` (done on the way: ${onTheWay.join(', ')})` : ''}; `
    + `${chainsDone} of ${chains.length} chains; ${skipLate ? 'the late steps left to their part; ' : ''}${((Date.now() - started) / 1000).toFixed(0)}s`); /* clock: log-time */
  if (out) writeFileSync(out, JSON.stringify({ world: worldId, size: mode, online, need: asked.label, items: last.items.map((i) => ({ kind: i.kind, id: i.id, how: i.how })), order: did, worldTasks: metWorld, worldSkills: metSkills, check: worldCheck, heard,
    ...(late ? { only: 'late' } : {}), ...(skipLate ? { skipped: 'late' } : {}), late: lateRan }) + '\n');
  return voiceUsed;
}
