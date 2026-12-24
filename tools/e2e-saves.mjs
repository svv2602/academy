// The groups of the walkthrough (npm run e2e -- --only <group>, tools/shot.mjs: E2E_ONLY=<group>) and the saves they
// start from. A group skips the game up to its place: the page starts with the group's save (version 5, written once
// in the tab before the game loads), "play" is pressed and only the blocks of the group are played; the checks at the
// end count only what the group played. Without a group the whole world is played from no save, as it always was.
//
// The world is cut into pieces that together are the whole walkthrough (PIECES): the first two friends, the next two
// (the mushroom king and the queen: the deer's chain goes with its star search), the deer and the finale, the shop,
// the tasks of the shop's world in two (the helpers, the differences and the puzzle; the steps of the number tasks, the
// English tasks and the trades), the collections, the tasks in breadth with the harder example, Pip, the logic tasks of
// the pack, the episodes of the fairies behind the waterfall.
// Every check of the whole walkthrough is in one of them. "tasks" is not a piece: it plays every friend from no save
// (every kind of task once: closed with its cross, the picture, the question, the deliberate mistake, the hint).
//
// The saves have the shape of defaultSave() of src/core/save.ts with the first world's progress in worlds.fairy;
// tools/e2e-saves.test.mjs reads each one with the game's own loadSave().
// Plain .mjs on purpose: tools/shot.mjs and tools/e2e.mjs import it under plain node.

/** The blocks of tools/shot.mjs a group may play, in the order the whole walkthrough plays them. */
export const BLOCKS = [
  'no-debug',       // the built game without ?debug: no window.__game, no frame counter, the quality lowered by itself
  'tab-start',      // the start screen in a tab of Chrome held sideways (757×298, the phone size only)
  'story',          // the cut-scenes (WORLD-13): a new save's introduction before the tour - taps, skip, every frame; none for a save played; the return of the crystal after the finale; shown again from the book
  'flyover',        // the tour of the world: a new save flies it and a tap ends it, a picture per point, none on a second entry or an old save (WORLD-11)
  'hidden-page',    // a hidden page pauses the introduction (TECH-05)
  'intro',          // the introduction heard to its end, the picture of the spawn
  'cat',            // a tap on the cat repeats the line (VOICE-08)
  'lead',           // the first minutes' lead: the nudge after a stand-still and the silent third achievement (2026-12-15)
  'bed',            // the unicorn's butterflies counted flew to the gazebo and opened the flower bed, its mark stored (PLAY-49)
  'bed-kept',       // a flower bed of an earlier visit stands open at once (PLAY-49)
  'stones',         // the three singing stones of the glade behind the waterfall: a note each by the action button, the song of all three, the mark stored at once (PLAY-62)
  'drawing',        // the drawing of the fairies behind the waterfall, its tree in the valley, its tile in the book (PLAY-50)
  'niche',          // the niche by the waterfall: the two halves of the little key picked up, put in, the niche open (PLAY-56)
  'castle-door',    // the round door in the castle's wall: opened by its task, the lantern lit, the garland (2026-12-13)
  'firefly',        // the wand of the fireflies given at the tree of the drawing, its three hidden signs lit (PLAY-57)
  'butterfly5',     // the unicorn's fifth butterfly: the caterpillar on a leaf to a branch, the chrysalis, the butterfly on his nose
  'crown',          // the queen's crown on the stump or the deer's antlers, her hide-and-seek by the stump
  'early-bed',      // «своё» before the glade: the cat's seed, the bed by the wicket planted, ripe, the rabbit by it (2026-12-07)
  'heroine',        // the heroine's model, her clips, her items (TECH-14, PLAY-04, PLAY-05)
  'world-sort',     // "sort" in the world (ARCH-09)
  'broken-talk',    // a conversation broken on purpose (PLAY-03)
  'tuning',         // the tuning panel (ARCH-14)
  'collisions',     // the heroine does not walk through a character
  'stand',          // the controls taken while she runs (a star's task, a talk, its panel): she stands in Idle; a key or a finger held through them does not move her after
  'secrets',        // the chest, the glade behind the waterfall, the fairy house and its room: each found once
  'creatures',      // the creatures of no task: both actions of each kind pictured, a tap on each - its own reaction
  'magic',          // the magic of the world from the shards; a point of the tour pictured at magic 0 and 1, a reload (WORLD-09)
  'finale',         // a finished quest replayed, the finale broken on purpose, then played
  'magic-crystal',  // the crystal restored brings the magic to 1 (WORLD-09)
  'book',           // the collection book against the save
  'pet',            // the pet of the first world: found by the action button, chosen in the book, after her after a reload (PLAY-09)
  'doze',           // the next arch and the picture (PLAY-36): the fairies done with no picture - the Tree, the hub, the pieces, the easel, the forest's arch open; all explored - the gold frame, the book, «Дослідниця»
  'mystery',        // the mysterious stars: the line of the day, a star's task - a mistake, closed and it stays, solved for 3 stars; the next day other places
  'collect',        // the collections: each of the six ways to take a find once, a whole set for 5 more, the page of the book
  'regrow',         // the finds grown again (PLAY-40): 5-6 a day, the cat's word near one, taken into the stash alone, others the next day
  'daytime',        // the time of day (src/game/daytime.ts): the morning and the evening where she stands, a picture each, no draw more than noon, noon again
  'lanterns',       // the feast of the lanterns at the pond: the evening let go, the cat's call, seven lanterns by the button, the count of the sky on the fifth, the flag, a light on the water by a real tap
  'context-loss',   // the picture lost: the game stands and goes on when it is back; not back in 10 s - saved, then "reload"
  'shop',           // the shop and the fitting room (PLAY-04, PLAY-05)
  'helpers',        // the helpers of a task: the owl's first rung at once, the abacus's ten frames, spent and counted
  'diff',           // find the differences (LEARN-18): two pictures drawn, a miss counts nothing, every difference found by a real touch, no leak
  'puzzle',         // the puzzle (LEARN-19): the pieces show the picture, a wrong drop goes back, turned by touches, every piece dragged for real onto its cell, no leak
  'wide',           // the tasks in breadth (LEARN-27): each of the five kinds closed, then its question, three mistakes and their rungs, solved; given by a character every other time, the level unmoved
  'logic',          // the logic tasks of the pack (LEARN-33): the pack brought, each kind closed, read off the page and worked out again, three mistakes and their rungs, solved; more stages; two times of three at the fox, the kind's own stage
  'prologue',       // the prologue «Ліра» (src/game/prologue.ts): two contexts of its own - a new save with ?hero=new (no name, the prologue by taps, then the introduction; none after a reload; the book; none without the flag), a first launch without network (none, the pack comes later, once at the next launch, «Пропустити»); a new game begun at home (?morning: the family room with no prologue, its parts on her way out - bridge, Tree, arch - then the introduction)
  'seasons',        // the seasons (WORLD-31): the pack of the seasons brought, the winter of the first world pinned and loaded - snow, the cat's word said and kept; the fox's snowman (a wrong move, solved, +3, the sticker kept); loaded again - the snowman in the pack
  'changes',        // «Що змінилось у світах» (PLAY-54): the shelf's second page by its own save - a silhouette, a mark in colour and new, one known by its world's flag; a tap tells it; eight tiles
  'perch',          // a place to sit up high (2026-12-09): a rock of the waterfall glade - «Посидіти», sits on its edge, a move gets her up
  'dare',           // «А складніше зможеш?» (LEARN-28): the card after a clean solve, put off, taken with a mistake, taken and solved - her level; not in the climb, not with a level fixed
  'cpa',            // the steps «things → picture → numbers» of the number tasks: each task at each step pictured, solved
  'worst',          // the worst task of each kind (tools/worst-tasks.json): the most things of each band of levels at each step, the longest line in both languages, measured
  'cat-check',      // «Перевір мене!» (2026-12-24): the cat's own answer on its card - measured on every level's picture, his mistake mended by taps, his right answer confirmed, each pressed amiss; once in a talk for its star
  'riddles',        // the funny word problems (LEARN-41): a story of each level and a catch closed, asked, read off and worked out again, three mistakes on their rungs, solved
  'riddle-day',     // the problem of the day (PLAY-63): the cat's card in the first world, ✕ to tomorrow, the next day solved, none again, none with the clock back
  'cat-race',       // the catch-up with the cat: its card once, the ball's button, caught and still finished, 3 ⭐ a day, left off the way
  'tens',           // numbers to 100 (LEARN-44) and the answer typed in digits (LEARN-29): the widest strips of each kind with the panel; three mistakes and their rungs where the second changes the picture; typed by taps once; one in Russian
  'en-tasks',       // the English tasks (Season 2, D1): closed, asked on the screen, three mistakes on their rungs, solved
  'pip',            // Pip (Season 2, G): met in the hub, his request of the fairies whole, note 2 and its bookmark, by the forest's arch, gone with English off, his model missing
  'signpost',       // the signpost in the forest (LEARN-40): its card, three rungs at a wrong place, solved at the right one with read recorded; closed with the cross
  'flights',        // the flights through rings of stars, the flower's and the leaf's: the button, steered to every ring, the price, the cross, no stars for it; stars, marks and world put back
  'plane',          // the same of the paper plane of the Sky Islands (online only), the cat aboard, and once more in their winter with the draw along the arc
  'carrot',         // the forest's carrot: its button, ripe as she watches, the rabbit beside her not behind her, eats, goes, the button again; her controls kept
  'burrow',         // the burrow, the cauldron and back (PLAY-48): in the forest the eyes in the dark burrow, the cat wonders - wished; the hub's cauldron calls to the fireflies, its card opens with them chosen, brewed; back - the cat sends her, drunk at its foot - lit
  'grown',          // the screens grown full (PLAY-67): the book under its tallest head with every world, every tab and page in both languages; the counters of 9999 stars; the cauldron with every world
  'pip3',           // Pip in the worlds 3-5 (WORLD-27/28): his request of each world, its piece, his grandpa met in the sea's scene of the piece, beside him in all three, his question; the map whole (online only)
  'farewell',       // the end of Pip's story (PLAY-43/44): the farewell at the hub with the map whole - home, his places empty; a visit at the hub, both in the world of the day (online)
  'board',          // the magic board in the hub (LEARN-32): the card with the finds to earn, the dots over a task, the card of the finds - one taken by a real tap, a stroke drawn; the layout of each
  'pet-gear',       // the things of the cat and the fawn: the fawn's tab once found, the rare one a silhouette, tried on, bought, on the bone
  'trade',          // the trades of the characters (PLAY-28): the choice, a trade, "not now", too few finds, "goodbye", the gift in the shop
  'world-gift',     // the residents' pieces of their world (PLAY-65): the fox's game again, solved, owes a card of the first world's pieces once a day, one taken; the save given back whole
  'juice',          // the juice of the screen (src/ui/juice.ts): off under ?debug, on here - a press springs and throws pieces, stars flash, the gift card pops, «reduce motion» quieter; the save given back whole
  'shop-sign',      // the signboard of the shop
  'parents',        // the gate, the version, the voice slider, the quality button
  'achievements',   // the set of achievements the piece earned; the scene of one at a stop point, ended by one tap (PLAY-08)
  'break',          // the cat's offer of a break at a stop point: "play on" in one tap, "till tomorrow", the sleeping cat, "Continue" (PLAY-20)
  'welcome',        // the cat's meeting on a new day: "where we stopped" by a tap on the cat, a hello and one star, the same day welcome back (PLAY-21)
  'code',           // the save as a code: copied, loaded on a game started again, the same game after the reload, the previous one given back (PLAY-16)
  'crash-guard',    // a mark of a build left by a fallen tab: the next launch one tier lower, kept, said under ?debug; a reload is no fall (src/core/crash-guard.ts)
  'leave',          // leaving the page saves the spot; after the reload she wears what the shop sold
  'looks',          // the four looks of the start screen, then the hair alone in the fitting room (PLAY-06)
  'build',          // the building of «Моя галявина» on its own plot (PLAY-64, PLAY-68): taps, budget, walls and door, reload, ripe beds
  'farm',           // the garden of the glade (2026-12-09): the first carrot ripe in a visit, the card of the seeds, the picked bed left empty, a treat cooked at the table
  'path',           // (piece pip-board) the picture first after the final, the nudge after a stand-still in every place, the shy board and the walk through an arch, Pip's short meeting (tools/shot-path.mjs, 2026-12-22)
  'vushko',         // (piece vushko) Вушко (src/worlds/glade/vushko.ts, 2026-12-21): the story begun at the wicket's burdock, he hides as she comes; a later day by the lever - by the plot, a finger on him - joy and the heart; the tracks and his gift, «Взяти»; the burrow; his asks (2026-12-22): the card with him, its count, the carrot fed, a path of three new pieces, his things by the burrow; kept through reloads
  'domino',         // (piece glade-gifts) «Ланцюжок доміно» (src/game/build/domino.ts): the first set of ten on load, a snake of six with a corner and a chain with a gap by the levers, «Штовхнути» by her finger - in order, a hit apart, the record, up again; the plot's calls the same with one and nine
  'year-gifts',     // the gifts of the seasons (WORLD-31): two winter stickers and a spring one before the gifts came - the snowman, the sled and the pysanka given once, their cards at the glade, none after a reload; the tab «Рік» with «Зима» and «Весна», the sled put by a finger
  'north',          // the second plot of the glade (2026-12-09): one «Будувати» by the seam, the nearer plot's; stored in worlds.glade.north, the first untouched; both built alike (the yard's pieces too) within 60 calls; a reload
  'gifts',          // the gifts of tasks (PLAY-65): the problem of the day solved owes the card of three, a gift taken and stored, ✕, the book takes it away, the seed of an empty bed, the longest words in uk and ru
  'orders',         // the orders of the building (LEARN-45), in grown: the cat's card on the glade, an order with two mistakes and rung 2, solved - «Задачі», the day's count, a card of a piece of the yard and the first world's pieces, the yard's taken; the save given back whole
  'family',         // (piece glade) mum and dad at home (src/worlds/glade/family.ts): a morning in the family's room, «Продовжити», supper; the save given back whole
  'start-again',    // "start again" (the parents' «Скинути прогрес»; none on the start screen) clears the save
];

/** The friends of the first world in the order the walkthrough plays them (src/worlds/fairy/quests.ts). */
export const FRIENDS = ['unicorn', 'fox', 'mushking', 'deer', 'queen'];
/**
 * The steps of each chain (src/worlds/fairy/quests.ts; the unit test compares): the fox and the king end theirs on a part hidden in the world.
 * Since item 1 «житель — одна задача» (2026-12-11) a resident asks one story in place of its questions; a save of these chains carries the
 * world's flag of chains moved (CHAINS_FLAG of src/game/chains.ts), or the world would count them again as old ones.
 */
export const CHAINS_FLAG = 'chains1';
/** The second move (A3c: the stories that left the chains of residents with a deed, src/game/chains.ts DROPPED_FLAG). */
export const DROPPED_FLAG = 'chains2';
export const CHAINS = { unicorn: 1, fox: 2, mushking: 2, deer: 1, queen: 1 };
/**
 * The steps of a chain that go on in the world with her controls hers - no card, no panel of a task to open or to solve: `TASK_STEPS`
 * of src/worlds/fairy/quests.ts without the ones played in the world's frame (`WORLD_TASKS`; the unit test compares).
 */
export const BACKGROUND_STEPS = ['butterflies', 'stars', 'part', 'hide'];
/**
 * The finished chain whose last step the walkthrough plays again while the deer's star search is on (tools/shot.mjs `shardInSearch`):
 * one that ends in a task, else one that ends in a part hidden in the world (`part`: the shard is walked onto). `quests` - the
 * chains as the page has them ({ id, chain, last }), `done` - the steps done, `except` - the one whose search it is. null - nobody.
 */
export function shardChain(quests, done, except) {
  const over = quests.filter((x) => x.id !== except && (done[x.id] ?? 0) >= x.chain);
  const task = over.find((x) => !BACKGROUND_STEPS.includes(x.last)), part = over.find((x) => x.last === 'part');
  return task ? { other: task, part: false } : part ? { other: part, part: true } : null;
}
/** The marks of a part found in the world (src/worlds/fairy/parts.ts): the hint said, the shard taken. */
const PART_FLAGS = { fox: ['fox_hint', 'part_fox'], mushking: ['mushking_hint', 'part_mushking'] };

/**
 * A skill as the save counts it after `tasks` tasks, one of them failed on purpose (the walkthrough does that; a single
 * wrong answer ends the run of clean solves). `level`: the one the skill starts at (START).
 */
const skill = (tasks, level = 1) => ({ level, streak: 0, tasks, first: Math.max(0, tasks - 1), errors: tasks ? 1 : 0 });
/** The skills of src/game/skills.ts in its order, but the late ones (no field of a fresh save). */
const SKILL_IDS = ['count', 'add', 'sub', 'compare', 'series', 'pattern', 'memory', 'classify', 'compose', 'en_words', 'en_phrases', 'read'];
/** The level a skill starts at, when not 1 (START of src/game/skills.ts): the composition of a number, English, reading. */
const START = { compose: 3, en_words: 2, en_phrases: 2, read: 3 };

/** defaultSave() of src/core/save.ts, written out (this file runs under plain node); the unit test compares the two. */
export function baseSave() {
  return {
    v: 5, era: 2, played: false, name: '', dress: '#ff7eb6', hair: '#8a5a3a', wings: true,
    stars: 0,
    skills: Object.fromEntries(SKILL_IDS.map((k) => [k, skill(0, START[k] ?? 1)])),
    fixed: Object.fromEntries(SKILL_IDS.map((k) => [k, 0])), playMinutes: {}, hard: { n: 0, list: [] },
    owned: [], gear: { head: null, wand: null, wings: 'wings_petals', trail: null }, wingColor: '#d8f6ff', achievements: {},
    recent: [], pip: { met: false, pieces: [], cap: 'purple' }, notes: [], words: [],
    shares: { math: 1, logic: 1, en: 1, read: 1 }, english: true,
    vol: { music: 0.5, sfx: 0.8, voice: 1 },
    tier: 2, launches: 0, pinTier: null,
    worlds: {},
  };
}

/**
 * A save of a game played up to a place: the friends `done` (their chains finished, their parts found), the stars, the skills their tasks counted
 * (`tasks`: skill -> number of tasks), the crystal restored or not. The rest is a new player's.
 */
/** The world's mark of the flower bed (src/worlds/fairy/bed.ts BED_MARK) and its flowers in the saves of the unicorn done (the unit test compares). */
export const BED_MARK = 'flowerbed', BED_KEPT = 5;
/**
 * A save with what the reserve brings home: its pet found and chosen (PETS of src/game/pets.ts, `shape`: no file), its
 * five babies saved (the reserve's field `rescued`) and their pen given (`parts`, src/game/rescued.ts), with the five
 * pieces of the reserve they bring (src/game/build/reserve-gifts.ts) given and their cards seen at the glade.
 */
export const RESCUED = ['leveret', 'marmot', 'gull', 'fennec', 'seal'];
/** The pieces of the reserve, one a baby saved (src/game/build/reserve-gifts.ts RESERVE_SHAPES; held equal by tools/e2e-saves.test.mjs). */
export const RESERVE_PIECES = ['trailcam', 'burrow', 'reeds', 'cactus', 'floe'];
function withReserve(s) {
  s.pets = [...new Set([...(s.pets ?? []), 'khovrashok'])];
  s.pet = 'khovrashok';
  s.worlds.reserve = { quests: {}, final: false, starsTaken: [], flags: {}, pos: null, rescued: [...RESCUED] };
  s.parts = { ...s.parts, pen: 1, ...Object.fromEntries(RESERVE_PIECES.map((k) => [k, 1])) };
  const glade = s.worlds.glade ?? { quests: {}, final: false, starsTaken: [], flags: {}, pos: null };
  s.worlds.glade = { ...glade, flags: { ...glade.flags, ...Object.fromEntries(RESERVE_PIECES.map((k) => [`gift_told_${k}`, true])) } };
  return s;
}
function played({ done, stars, tasks, final = false }) {
  const s = baseSave();
  s.played = true; s.stars = stars; s.launches = 1;
  for (const [k, n] of Object.entries(tasks)) s.skills[k] = skill(n, s.skills[k].level);
  const flags = Object.fromEntries([CHAINS_FLAG, DROPPED_FLAG, ...done.flatMap((id) => PART_FLAGS[id] ?? [])].map((f) => [f, true]));
  s.worlds.fairy = { quests: Object.fromEntries(done.map((id) => [id, CHAINS[id]])), final, starsTaken: [], flags, pos: null };
  // The cat's word of the finds grown again said today (as in the save below, and the forest's): the seed of the unicorn's bed
  // now waits in the cat's queue from the first frames (its chain is done at once, A3c), so the word of a find by the
  // heroine's place waits behind it and the check of the queue counts it unsaid; the block "regrow" turns the day itself
  s.worlds.fairy.regrow = { day: todayKey(), taken: [], told: true };
  // and the cat's word of the boost (A5a): once a game, at ten stars - the pieces that count the words of events do not wait for it
  s.pip = { ...s.pip, told: [...(s.pip.told ?? []), 'cat_boost'] };
  // the unicorn's butterflies counted: the flower bed at the gazebo bloomed (PLAY-49, src/worlds/fairy/bed.ts), as it does in play
  if (done.includes('unicorn')) s.worlds.fairy.marks = { [BED_MARK]: { v: String(BED_KEPT), day: '2026-12-01' } };
  // a world done goes on by its artifact, as before the explorer's key (PLAY-36): the parents' free pass - the arches and
  // the cat's words of the pieces stay theirs; the key's own rule is the block "doze" (tools/shot.mjs)
  if (final) s.freeArches = true;
  return s;
}

/**
 * The achievements a piece earns (PLAY-08, R06): the scenes the walkthrough saw and closed plus the ones still waiting in
 * the queue (tools/shot.mjs, block "achievements"). None of the saves holds an achievement: all of them are earned in
 * play. The first task, a task tried again after a mistake and the first shard come with any chain - from the play
 * itself or from the save's quests and skills (each skill with a mistake, see `skill`). "All skills" needs the
 * composition of a number, which only the deer's chain trains (the saves hold none of it); the artifact is the crystal
 * restored - in the finale, or in the shop's save. The block "secrets" (the piece world2b) finds the chest and the two
 * other secrets: the chest and three secrets. Not every star on the ground is taken by the walkthrough, so those stars
 * are never earned; one day, under fifty tasks, a mistake in every run of clean solves.
 */
const ACH_BASE = ['first_shard', 'first_task', 'try_again'];
/** The skills of a save with the first world done (the pieces tasks2 and pip, pip2). */
const PIP_TASKS = { count: 2, add: 2, sub: 2, compare: 2, series: 2, pattern: 2, memory: 1, classify: 1 };
/**
 * The world as the piece world1 leaves it (its save written out by a local run before its chains, 2026-12-14, phone and
 * desktop alike): the cut-scenes, the prologue and the tour seen, the short introduction told, the star its blocks pick up
 * (index 2), the regrowth told today, a few launches, standing where the tour leaves her. The piece world1u starts
 * from it, so its blocks meet the world they met when world1 played them right after its own.
 */
const introDone = () => {
  const s = played({ done: [], stars: 1, tasks: {} });
  s.launches = 3;
  Object.assign(s.worlds.fairy, {
    starsTaken: [2], pos: [0, 14], intro: 'short',
    flags: { ...s.worlds.fairy.flags, story_prologue: true, story_intro: true, toured: true },
    regrow: { day: todayKey(), taken: [], told: true },
  });
  return s;
};
/** The unicorn's chain done: the save of the pieces collect and wide. */
const unicornDone = () => played({ done: ['unicorn'], stars: 8, tasks: { count: 1, add: 1, compare: 1 } });
/** The hub visited: its tour seen, the forest's arch awake (its flags as the hub marks them, tools/worlds.mjs part hub). */
/** The fox's chain done, as in world2's save: the save of the pieces logic, seasons, fairy-ep and fairy-ep2. */
const foxDone = () => played({ done: ['unicorn', 'fox'], stars: 8, tasks: { count: 1, add: 1, compare: 1, series: 1, pattern: 1, classify: 1 } });
/**
 * The fox's chain done, the find of the day taken today (src/game/daily-find.ts: none lies out) - the save of the pieces
 * of the fairies' episodes. Where the day's find lies depends on the date, and a block that walks her over it picks it
 * up; its word (daily_find) then waits for a quiet moment its scene does not give, and is lost after 20 s - in one order
 * of the blocks or another, depending on the day (the split of 2026-12-08). The day as the game keeps it (local time,
 * src/game/playtime.ts dayKey): a piece started at midnight may still meet it.
 */
/** Today as the game keeps it (local time, src/game/playtime.ts dayKey). */
// A game not played in order (WorldDef.inOrder, src/game/in-order.ts): the deer begun out of turn - every friend is in the
// first world, as in a game played before the rule. For the pieces that play or meet a friend after the next one.
export const OUT_OF_ORDER = { deer: 1 };
const outOfOrder = (s) => { Object.assign(s.worlds.fairy.quests, OUT_OF_ORDER); return s; };
/** The groups whose save is a game not in order (`outOfOrder`): world2 plays the queen, fairy-ep2 her crown. */
export const NOT_IN_ORDER = ['world2', 'fairy-ep2'];
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fairiesDay = () => { const s = foxDone(); s.worlds.fairy.daily = todayKey(); return s; };
/**
 * The fox's chain done and the tree of the fairies' drawing found (its mark, as the block "drawing" leaves it): the save
 * of the piece fairy-ep2, whose fox's hiding place is by that tree.
 */
const drawingFound = () => { const s = fairiesDay(); s.worlds.fairy.marks = { ...(s.worlds.fairy.marks ?? {}), drawing: { v: 'tree', day: '2026-12-01', told: true } }; return s; };
const emptyWorld = () => ({ quests: {}, final: false, starsTaken: [], flags: {}, pos: null });
const withHub = (s) => { s.worlds.hub = { ...emptyWorld(), flags: { toured: true, woke1: true } }; return s; };
/** The whole world from no save (no group): every piece's. */
export const ACH_WHOLE = [...ACH_BASE, 'secret_chest', 'three_secrets', 'all_skills', 'first_artifact'];

/**
 * The groups: the save each starts from (null: no save, a new player), the friends whose chains it plays, the blocks,
 * the achievements it earns (`ach`, a piece only).
 * The size decides the rest as it always did (tools/e2e.mjs): desktop is played offline and without the voice.
 */
export const GROUPS = {
  // a new player, no friend: the published game without ?debug, the introduction of the cut-scenes, the tour of the
  // world, a hidden page, the introduction, the cat
  world1: { save: null, friends: [], blocks: ['tab-start', 'story', 'flyover', 'hidden-page', 'intro', 'cat', 'lead'], ach: [] },
  // friend 1 from the start of the world played (2026-12-14: world1 came to 1356-1385 s of its 1800 on the slow desktop
  // runner, 75-77 % - the unicorn's chain 606-608 s and the bed 94-97 s of them): the flower bed its butterflies open, the
  // first task's praise before the first shard
  world1u: { save: () => introDone(), friends: ['unicorn'], blocks: ['bed', 'achievements'], ach: ACH_BASE, shard: 'during' },
  // friend 2 from the unicorn done, a piece of its own (2026-12-14: the two friends alone took some 1000 s of 1800 on a
  // slow runner). The cat's "go on" after a shard: world1 presses it while the thanks sound, this one after them.
  world1b: { save: () => unicornDone(), friends: ['fox'], blocks: ['achievements'], ach: ACH_BASE, shard: 'after' },
  // friends 3 and 5 (the mushroom king, the queen); then the debug show of "sort", a broken talk, the collisions, the
  // creatures, the magic of four shards (the shards its chains gave back) - none of them needs the finished world
  world2: {
    // a game not in order (the deer begun): the queen is in the world before the deer's chain is done - played first: with
    // the king done the deer begun would be next in turn, the queen not yet
    save: () => outOfOrder(played({ done: ['unicorn', 'fox'], stars: 8, tasks: { count: 1, add: 1, compare: 1, series: 1, pattern: 1, classify: 1 } })),
    friends: ['queen', 'mushking'], blocks: ['world-sort', 'broken-talk', 'collisions', 'creatures', 'magic', 'achievements'], ach: ACH_BASE,
  },
  // the tuning panel, the stand (no walking under a taken control) and the three secrets: the second half of world2
  // (2026-12-08: world2 came to 1377-1389 s of its 1800 on desktop, offline and silent, 77 % - its two chains 356-438 s,
  // these three 387-592 s). None of them reads the chains of world2: the save is that of its end - four friends done, the
  // deer's chain open (the stand opens its sort). The secrets earn the chest and three secrets here.
  world2b: {
    save: () => played({ done: ['unicorn', 'fox', 'mushking', 'queen'], stars: 20, tasks: { count: 2, add: 1, sub: 2, compare: 2, series: 2, pattern: 1, memory: 1, classify: 1 } }),
    friends: [], blocks: ['tuning', 'stand', 'secrets', 'achievements'], ach: [...ACH_BASE, 'secret_chest', 'three_secrets'],
  },
  // the deer: its star search with everything around it; then the finale and the return of the crystal (a save played:
  // no introduction), the book and its scene shown again, the fawn that waits after the deer's chain (found, chosen,
  // after her after a reload); the parents' section, the code and "start again" are the piece parents-code
  finale: {
    // Six examples with mistakes (LEARN-11), so that the parents' section has more than its five hardest to show (PLAY-15):
    // addition and take away only - the deer's chain has neither, so none of them comes back in place of its steps.
    // A made-up name and a look of her own (not a new player's): the block "code" sees them come back through a code.
    save: () => ({ ...played({ done: ['unicorn', 'fox', 'mushking', 'queen'], stars: 20, tasks: { count: 2, add: 1, sub: 2, compare: 2, series: 2, pattern: 1, memory: 1, classify: 1 } }),
      name: 'Мірабелла', dress: '#5cc8ff', hair: '#f5d16b',
      hard: { n: 12, list: [['add:8+5', 3, 5], ['sub:13-6', 4, 4], ['add:7+6', 1, 9], ['sub:15-8', 2, 2], ['add:9+4', 2, 7], ['add:6+7', 1, 3]]
        .map(([k, e, at]) => ({ k, l: 3, e, c: 0, at })) } }),
    friends: ['deer'], blocks: ['story', 'finale', 'magic-crystal', 'book', 'achievements'], ach: [...ACH_BASE, 'all_skills', 'first_artifact'],
  },
  // the parents' section, the save moved by a code, the page left and "start again" (then a new player's book): the second
  // half of finale (2026-12-05: it came to 1379 s of its 1800 on desktop, 77 % - the parents' section 345 s and the code
  // 169 of it). None of them reads what the deer, the finale, the book or the fawn did; they read the save: finale's (its
  // name, look and hard examples) as the finale leaves it - every chain done, the crystal restored ("start again" clears a
  // world done) - with the answers and the helpers of today that the tasks of the deer would have kept (parentsData).
  // Not upright: the phone held upright plays the parents' section in its own piece (portrait).
  'parents-code': {
    save: () => {
      const fin = GROUPS.finale.save(), d = new Date(), p = (n) => String(n).padStart(2, '0');
      const s = played({ done: FRIENDS, stars: fin.stars + 6, tasks: PIP_TASKS, final: true });
      delete s.freeArches;      // the finale played gives no free pass: the section turns it on and off itself
      // every skill with a task, as a child's game has them (2026-12-06): the late ones get their field with the first task,
      // and the section shows a skill's row only then (src/game/skills.ts shownSkills) - with none of them the tables and
      // the report were measured two rows short. English reading opens at the third level of the words.
      for (const [k, n, level] of [['attention', 2, 1], ['assemble', 2, 1], ['en_words', 3, 3], ['en_phrases', 2, 2], ['en_read', 1, 3], ['read', 2, 3], ['problems', 2, 1], ['measure', 2, 1], ['time', 2, 1]]) s.skills[k] = skill(n, level);
      return { ...s, name: fin.name, dress: fin.dress, hair: fin.hair, ...parentsData(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`) };
    },
    friends: [], blocks: ['parents', 'code', 'crash-guard', 'leave', 'start-again'], ach: [...ACH_BASE, 'first_artifact'],
  },
  // the world done, the crystal restored, the 52 stars the whole walkthrough comes to the shop with: the star wand and
  // the hat, then too few for the sparkles. The heroine went to a piece of her own (below) on 2026-12-13. The explorer's key (block "doze") played here from 2026-11-29 until it took a third
  // of the piece (2026-12-05: 441 s of desktop-tall's 1441, 80 % of the limit): it is tasks2's now, from the same save.
  shop: {
    save: () => played({ done: FRIENDS, stars: 52, tasks: { count: 2, add: 2, sub: 2, compare: 2, series: 2, pattern: 2, memory: 1, classify: 1 }, final: true }),
    friends: [], blocks: ['book', 'shop', 'pet-gear', 'achievements', 'break', 'welcome', 'leave', 'looks'], ach: [...ACH_BASE, 'first_artifact'],
  },
  // The heroine in a piece of her own from the shop's save (2026-12-13): with the new heroine's season wear and medallion
  // her block took 882-1481 s of desktop shop's 1800 (killed at the limit on the slow runner; on dev with the old heroine
  // 465 s of 1615). Her sheets' pictures are the phone's only (tools/shot.mjs); she needs none of the shop's blocks.
  heroine: {
    save: () => GROUPS.shop.save(),
    friends: [], blocks: ['heroine', 'pet'], ach: [...ACH_BASE, 'first_artifact'],
  },
  // the helpers of a task, the differences and the puzzle: a piece of their own from the shop's save (2026-11-21: with
  // them the shop's piece on desktop was killed at its 1350 s - the puzzle alone took 560 s there). Each of them sets up
  // what it needs itself (its stars, its day, its lever): none needs the shop's blocks.
  // The explorer's key (PLAY-36, block "doze") plays first, from this save of the fairies done: in collect it took the
  // desktop-tall run to its 1350 s under swiftshader (2026-11-29, doze 362 s), in the shop to 1441 s of 1800 (80 %,
  // 2026-12-05, doze 441 s); here, the shortest piece of the shop's save, is the most room. It sets up its own save and
  // puts it back (the fairies, the hub, Pip, the free pass, the achievements), so no block after it reads what it did.
  // The explorer's key in a piece of its own since 2026-12-08 (tasks2b): tasks2 came to 1200-1330 s of its 1800 on desktop
  // (the puzzle 574-630 s, the key 436-486 s of it).
  tasks2: {
    save: () => played({ done: FRIENDS, stars: 52, tasks: { count: 2, add: 2, sub: 2, compare: 2, series: 2, pattern: 2, memory: 1, classify: 1 }, final: true }),
    friends: [], blocks: ['helpers', 'diff', 'puzzle'], ach: [...ACH_BASE, 'first_artifact'],
  },
  // the explorer's key (PLAY-36, block "doze") alone, from tasks2's save: it sets up its own save and puts it back
  tasks2b: {
    save: () => played({ done: FRIENDS, stars: 52, tasks: { count: 2, add: 2, sub: 2, compare: 2, series: 2, pattern: 2, memory: 1, classify: 1 }, final: true }),
    friends: [], blocks: ['doze', 'shop-sign'], ach: [...ACH_BASE, 'first_artifact'],
  },
  // the steps of the number tasks, the English tasks and the trades of the characters: the second half of tasks2, from
  // the same save (2026-12-05: tasks2 came to 1535 s of its 1800 on desktop, 85 %, and 1470 on desktop-tall - the English
  // tasks two and a half times as long since the kinds of Season 2, step 3; this half took 640-770 s of it). Each block
  // sets up what it needs itself and puts it back (the stash as it was); none reads a block of tasks2. The
  // residents' pieces of their world (PLAY-65, block world-gift) last: this piece had room (the gates of 2026-12-06: 504-807 s).
  tasks3: {
    save: () => played({ done: FRIENDS, stars: 52, tasks: { count: 2, add: 2, sub: 2, compare: 2, series: 2, pattern: 2, memory: 1, classify: 1 }, final: true }),
    friends: [], blocks: ['cpa', 'en-tasks', 'trade', 'world-gift'], ach: [...ACH_BASE, 'first_artifact'],
  },
  // the worst task of each kind (tools/worst-tasks.json, src/game/tasks/worst.test.ts), opened by its seed and measured:
  // a random task decided whether a gate was green (2026-12-05: the ninth thing of a count under "close" on 832x384 in one
  // run, not in the next). 102 tasks, ~35 s on a Mac and 166-455 s on the runner, whose frames are slow: in tasks2 it took
  // that piece to 1242 s of its 1800 on desktop, so it is a piece of its own. tasks3's save; the block puts the step and
  // the language back. Not upright: the customer took the tasks out of the phone held upright («Один кусок», 2026-12-05).
  worst: {
    save: () => played({ done: FRIENDS, stars: 52, tasks: { count: 2, add: 2, sub: 2, compare: 2, series: 2, pattern: 2, memory: 1, classify: 1 }, final: true }),
    friends: [], blocks: ['worst', 'cat-check', 'riddles'], ach: [...ACH_BASE, 'first_artifact'],
  },
  // the funny word problem of the day (block riddle-day, PLAY-63): worst's save, a piece of its own since 2026-12-10 -
  // worst with it came to 1291 s of its 1800 on desktop (the gate 48620257569: worst 587 s, riddle-day 403, riddles 241).
  // The block sets its day and its mark itself and puts them back; it reads nothing of worst or riddles. Not "riddle-day":
  // that is its block.
  'day-problem': {
    save: () => played({ done: FRIENDS, stars: 52, tasks: { count: 2, add: 2, sub: 2, compare: 2, series: 2, pattern: 2, memory: 1, classify: 1 }, final: true }),
    friends: [], blocks: ['no-debug', 'juice', 'riddle-day', 'cat-race'], ach: [...ACH_BASE, 'first_artifact'],
  },
  // Pip (Season 2, step 2, part G): the first world finished, Pip not met yet, English on - the shop's save. The block
  // goes to the hub (his meeting), back to the fairies (his request, note 2), to the forest (his place by the arch),
  // turns English off and back, and opens a page of its own with his model refused. It ends in the first world.
  // The signpost (LEARN-40) goes to the forest itself; the magic board (LEARN-32) to the hub.
  // Pip's blocks came to the limit of a piece (2026-12-03, CI 47156480085: desktop-tall killed at 1800 s on a slow runner,
  // every block 1.5-1.65 times its time of the run before): split in two pieces, each under 60 % of the limit there - this
  // one and pip2 (their first green run, CI 47169440969, desktop-tall on a slow runner: 987 s and 1053 s).
  // The signpost and the board in a piece of their own since 2026-12-08 (pip-board): pip came to 1169-1244 s of its 1800 on
  // desktop, the block pip alone 862-882 s of it.
  pip: { save: () => played({ done: FRIENDS, stars: 52, tasks: PIP_TASKS, final: true }), friends: [], blocks: ['pip'] },
  // the signpost (LEARN-40, in the forest) and the magic board (LEARN-32, in the hub): pip2's save - Pip met, the hub
  // visited, as the block pip leaves them; neither reads what the block pip did. Not "pip3": that is a block of pip2.
  // The forest as the block pip leaves it too - been in before, and today: a place she stood (`pos`; src/game/travel.ts
  // takes a world with none for a first entry, and the cat's first hint, go_next, came over the signpost's question on a
  // slow runner, CI 48256582732), at its spawn (src/worlds/forest/layout.ts SPAWN at the default scale 1.6), and the
  // cat's word of its finds grown again said today (regrow_hi, src/game/collect-items.ts) - they lie at the day's
  // places, and on 2026-12-09 one lay by the post: the word came over the question on its second rung (desktop, silent).
  'pip-board': {
    save: () => { const s = withHub(metPip(played({ done: FRIENDS, stars: 52, tasks: PIP_TASKS, final: true }))); s.worlds.forest = { ...emptyWorld(), pos: [32, 3.2], regrow: { day: todayKey(), taken: [], told: true } }; return s; },
    // the carrot plays between them: she is in the forest after the signpost, so it costs no change of world (in pip2 it
    // cost two, and that piece stood at 1346 s of its 1800 on the runner without it, CI 49875939024)
    // the paper plane of the islands (online only) after the signpost: four changes of world, a room for them only here:
    // 130 s, the whole piece 621 s of its 1800 on mobile (the probe 51303605882, 2026-12-23)
    // the block path (online only: the phone's size) last, it opens the page anew by itself; here for the room - 345-364 s of
    // the 1800 on mobile (the gates of 2026-12-22), path 130 s on a Mac
    friends: [], blocks: ['signpost', 'plane', 'carrot', 'board', 'path'],
  },
  // Pip's second piece: the same save with Pip met (he is met in the piece pip) and the hub visited (the fireflies' recipe
  // asks the finds of its world and the one before it: shown once the forest is open). The blocks of the forest go there themselves (`toForest`,
  // tools/shot.mjs); Pip in the worlds 3-5 (online only, ONLINE_ONLY) and his farewell set their own save.
  pip2: { save: () => withHub(metPip(played({ done: FRIENDS, stars: 52, tasks: PIP_TASKS, final: true }))), friends: [], blocks: ['flights', 'burrow', 'pip3', 'farewell'] },
  // The screens grown full (PLAY-67, 2026-12-06): what a child's game fills and a piece's save leaves thin - a page of the
  // book under a whole session's head lay over its buttons, the parents' tables over theirs. pip2's save (the hub open: the
  // cauldron is there). A piece of its own: a picture of the book takes some 13 s on the runner, 24 of them took finale
  // and pip2 to the edge of 60 %; the next screens that grow (the season's) come here too.
  // and the numbers to 100 (LEARN-44, the block tens): worst had no room left for it - 1561 of 1800 s on the runner with it
  // (desktop, 2026-12-06), past the share of a piece; grown had (desktop-tall 303-309 s). The orders of the building
  // (LEARN-45, the block orders: online only, it opens the place itself) here too: glade had no room left within 60 %
  // (desktop-tall 985-993 s with build and gifts, the lead's trials of 2026-12-06), grown had (556-563 s).
  grown: { save: () => withHub(metPip(played({ done: FRIENDS, stars: 52, tasks: PIP_TASKS, final: true }))), friends: [], blocks: ['grown', 'tens', 'orders'] },
  // «Моя галявина» (PLAY-64, PLAY-68, 2026-12-06): the building and the beds on the plot of the place itself
  // (?debug&world=glade), later its guests. It opens after the first world (the customer's answer 5), so the first
  // world done; a piece of its own: the block build takes some 2.5 min on the runner (try 47641221662: 119-148 s), and
  // parents-code, where it was tried, is the parents' long lists' (45 % of its limit with it). The gifts of tasks (PLAY-65)
  // here too: the card needs the glade open - the first world played, as this save has it.
  // The gifts in a piece of their own since 2026-12-09 (glade-gifts): the garden of the customer's word that day («ок, делаем
  // сразу все пункты по максимуму») grows the block build, and glade came to 983-1013 s of its 1800 on mobile (build 395-721,
  // gifts 137-230; the gates 48252892412, 48258253301 and the lead's of 2026-12-09). Offline (desktop) build is skipped
  // (ONLINE_ONLY): the piece glade plays no block there.
  // farm, north and year-gifts in glade-gifts since 2026-12-13: on the phone build alone came to 1067 s and glade to 1745 of
  // its 1800 with them (the gate 49138750025); each enters the plot and gives the save back by itself, none reads build's.
  // with Khovrashok of the reserve found and walking after her (a figure of our own, src/game/pet-shape.ts) and its five
  // babies saved with their pen given (src/game/rescued.ts): the glade and the hub of a build with no reserve in its
  // registry show them with no warning and no empty place (the lead, 2026-12-12)
  glade: { save: () => withReserve(played({ done: FRIENDS, stars: 52, tasks: PIP_TASKS, final: true })), friends: [], blocks: ['build', 'family'] },
  // the gifts of tasks (PLAY-65) from glade's save: the card needs the glade open - the first world played, as this save has it
  'glade-gifts': { save: () => played({ done: FRIENDS, stars: 52, tasks: PIP_TASKS, final: true }), friends: [], blocks: ['farm', 'north', 'year-gifts', 'gifts', 'domino'] },
  // Вушко's story and his asks, a piece of their own since 2026-12-22: with the asks the block came to 238 s on a fast runner
  // (it was 111 s on a slow one), and glade-gifts was at 1496 of its 1800 s before them (the trial 51135363292, the gate
  // 51072036411); glade has no room either (build alone 866-1067 s). It takes the save whole before and gives it back.
  vushko: { save: () => played({ done: FRIENDS, stars: 52, tasks: PIP_TASKS, final: true }), friends: [], blocks: ['vushko'] },
  // the collections (PLAY-25), a piece of their own: in world1 the desktop run went past its 1080 s with them, and the
  // shop's on desktop has no room either (it came to them at 976 s). The unicorn's chain done, as in world2's save: "Play"
  // is a stop point and earns its achievements there; then no friend to play, the finds alone.
  // The finds grown again follow them.
  collect: { save: () => unicornDone(), friends: [], blocks: ['collect', 'regrow'], ach: ['first_shard', 'first_task'] },
  // The tasks in breadth (LEARN-27), the harder example she may ask for (LEARN-28) and the picture lost, a piece of their
  // own from the save of collect (2026-12-06): with them collect came to 1207-1230 s of its 1800 in five gates (67-68 %,
  // past the 60 % of TRY_LIMITS), the block collect alone 564-602 s of it on desktop and desktop-tall, these three
  // 460 s. Both task blocks need a finished chain with addition in it (the unicorn's) and put the skills back as they
  // were; the picture lost reads nothing of any block.
  wide: { save: () => unicornDone(), friends: [], blocks: ['wide', 'dare', 'perch', 'daytime', 'lanterns', 'context-loss'], ach: ['first_shard', 'first_task'] },
  // The logic tasks of the pack (LEARN-33), a piece of their own: twenty stages of six kinds, eleven of them with three
  // mistakes each. The fox's chain done (world2's save): its game played again gives the kinds of the patterns.
  // the shelf's page of what changed in the worlds (PLAY-54) sets its own save: here, a piece with room (TRY_LIMITS, tools/ci-pieces.mjs)
  logic: { save: () => foxDone(), friends: [], blocks: ['bed-kept', 'logic', 'changes'] },
  // The seasons (WORLD-31), a piece of their own as the pack of the logic tasks is (tools/world-files.mjs PACKS): the
  // winter of the first world and the fox's request in it. The fox's chain done (her request comes after it); the block
  // loads the page again twice and leaves the winter pinned off after it.
  seasons: { save: () => foxDone(), friends: [], blocks: ['stones', 'mystery', 'early-bed', 'seasons'] },
  // The prologue «Ліра», a piece of its own as every pack is (tools/world-files.mjs PACKS): its block opens contexts of its
  // own with fresh saves, whatever this one is.
  prologue: { save: () => foxDone(), friends: [], blocks: ['prologue'] },
  // The episodes of the fairies behind the waterfall (PLAY-50, PLAY-55-57: the drawing, the fox's hiding place, the niche,
  // the wand of the fireflies), a piece of their own from the save of logic: with them logic came to 1424 s of its 1800
  // on desktop-tall and 1440 on desktop (2026-12-05, past the 60 % of TRY_LIMITS), 612 s of it theirs. Each block sets up
  // what it needs itself and keeps its marks; none reads a block of logic.
  // the episodes of the fairies, in two pieces since 2026-12-08 (the gate's desktop-tall job of 1213-1772 s on five runs,
  // past the 60 % of 1800): the drawing first (its book closed is where the save's scenes of achievements come) and the
  // niche after it (it is found by the drawing's crack); the fifth butterfly not last (the word of the day's find it
  // queues is said in the calm of the block after it); the early bed last
  'fairy-ep': { save: () => fairiesDay(), friends: [], blocks: ['drawing', 'niche', 'castle-door', 'butterfly5', 'firefly'] },
  // the fox's hiding place is by the drawing's tree: the piece starts with it found
  // (a game not in order: the crown is the queen's, and she is in the world before the deer's chain is done)
  'fairy-ep2': { save: () => outOfOrder(drawingFound()), friends: [], blocks: ['crown'] },
  // every friend from no save, nothing else: every kind of task once (not a piece of the world: the pieces have it all)
  tasks: { save: null, friends: FRIENDS, blocks: [] },
  // A phone held upright is a tab of the browser: the installed game is always lying (the manifest's «landscape»). Upright
  // there is only what comes before the game is installed - the start screen, the introduction, the parents' section -
  // and that is all the size plays (the customer, 2026-12-05: «Один кусок»). A new player; the parents' section gets the
  // answers, the helpers and the hard examples it shows for the time of its block (PARENTS_DATA), then its own back.
  portrait: { save: null, friends: [], blocks: ['story', 'intro', 'parents'], ach: [] },
};

// Blocks moved between the pieces on 2026-12-13, by their seconds on the slow runner (the gates of that day): no piece is
// to take more than 69 % of its 1800 s. world1 came to 1602 s (its two friends went apart, world1b, on 12-14) - no-debug went to day-problem (with juice,
// tasks3's 1353 s; hidden-page stays: it needs a new player), stones and mystery to seasons (with early-bed, fairy-ep2's 1392 s); shop-sign
// (1353 s) to tasks2b, finale's pet (1295 s) to heroine, pip2's scroll (1273 s) to pip-board (the scroll is gone, 2026-12-15). Each sets up what it needs.
/** The groups that together play the whole world: CI plays each of them in each size but the phone held upright. */
export const PIECES = ['world1', 'world1u', 'world1b', 'world2', 'world2b', 'finale', 'parents-code', 'shop', 'heroine', 'tasks2', 'tasks2b', 'tasks3', 'collect', 'wide', 'pip', 'pip-board', 'pip2', 'logic', 'seasons', 'prologue', 'fairy-ep', 'fairy-ep2', 'worst', 'day-problem', 'grown', 'glade', 'glade-gifts', 'vushko'];
/** The size of a tab of the browser held upright, and the one piece it plays (GROUPS.portrait). */
export const UPRIGHT = 'mobile-portrait';
export const UPRIGHT_PIECES = ['portrait'];
/** The pieces a size plays: the whole world in pieces, or - held upright - what comes before the installation. */
export const piecesOf = (size) => (size === UPRIGHT ? UPRIGHT_PIECES : PIECES);
/** Every piece of some size. */
export const ALL_PIECES = [...PIECES, ...UPRIGHT_PIECES];
/**
 * What the parents' section shows that a new player has not got yet, put into the save for the block "parents" of the
 * piece portrait (tools/shot.mjs) and taken away after it: the six examples with mistakes of the piece finale (more than
 * its five hardest), the last answers of two skills - timed, clean and not - and the helpers of the week.
 */
export function parentsData(today) {
  const fin = GROUPS.finale.save();
  // the shape of src/core/save.ts SkillAnswer: the kind, right at the first try (1) or not, its ms, its day
  const answer = (t, ok, ms) => ({ t, ok, ms, d: today });
  return {
    hard: fin.hard,
    answers: { add: [answer('add', 1, 4200), answer('add', 0, 9100), answer('add', 1, 3800), answer('add', 1, 5200)],
      count: [answer('count', 1, 2600), answer('count', 1, 3100), answer('count', 0, 7400)] },
    helps: { [today]: { hint: 2, owl: 1 } },
  };
}

/**
 * The blocks the whole walkthrough (no group: the nightly run and "try all") leaves to the pieces (2026-11-22: the
 * whole run came to 77 % of its 3600 s on a slow runner). Each of them is a check of its own: no reload, the save, the
 * tuning and the queue of the achievements as they were, and no block after it reads what it did. "no-debug" stays in
 * the whole run: it checks the build without ?debug, for a few seconds. The puzzle of the whole run plays its levels 1
 * and 5 only; the pieces (tasks2) play 1, 3, 5 and the twins of level 4 (tools/shot.mjs). The rule for a next world:
 * one block of it in the whole run, the rest in its pieces (docs/14-architecture.md).
 */
export const PIECES_ONLY = ['prologue', 'worst', 'cat-check', 'riddles', 'riddle-day', 'cat-race', 'tens', 'grown', 'build', 'family', 'farm', 'north', 'gifts', 'orders', 'world-gift', 'juice', 'hidden-page', 'tuning', 'daytime', 'lanterns', 'context-loss', 'looks', 'wide', 'dare', 'doze', 'pip', 'signpost', 'burrow', 'pip3', 'farewell', 'board', 'logic', 'seasons', 'year-gifts', 'domino', 'vushko', 'path', 'bed-kept', 'drawing', 'niche', 'castle-door', 'firefly', 'butterfly5', 'crown', 'early-bed'];

/**
 * The mark of the prologue seen (src/game/prologue.ts PROLOGUE_WORLD, PROLOGUE_ID; the unit test compares): a game
 * played up to a place has seen it, as the heroine's first launch shows it at "Play" (the new heroine, 2026-12-12).
 */
export const PROLOGUE_WORLD = 'fairy', PROLOGUE_ID = 'story_prologue';
/**
 * The save `s` (a save object, or null for none) marked as having seen the prologue, in place: the one way every tool
 * that writes a save of its own into "amw-save" keeps the prologue from coming at "Play" (null stays null - a new game
 * meets it; tools/world-pass.mjs passPrologue closes it there).
 */
export function seenPrologue(s) {
  if (!s) return s;
  const worlds = s.worlds ??= {};
  const w = worlds[PROLOGUE_WORLD] ??= { quests: {}, final: false, starsTaken: [], flags: {}, pos: null };
  w.flags = { ...w.flags, [PROLOGUE_ID]: true };
  return s;
}
/** The groups whose save has not seen the prologue: their block plays it (tools/shot-prologue.mjs). */
export const PROLOGUE_UNSEEN = ['prologue'];

/**
 * The save a group starts from, as the text to put into localStorage "amw-save", or '' for none. Without the voice
 * the save holds the voice volume 0, as the parents' section writes it. Every save of a group has seen the prologue
 * but those of PROLOGUE_UNSEEN.
 */
export function startSave(group, { mute = false } = {}) {
  const g = GROUPS[group];
  if (!g) throw new Error(`unknown group "${group}": expected ${Object.keys(GROUPS).join(', ')}`);
  const s = g.save ? g.save() : null;
  if (!s) return '';
  if (mute) s.vol.voice = 0;
  if (!PROLOGUE_UNSEEN.includes(group)) seenPrologue(s);
  return JSON.stringify(s);
}

/**
 * Pip met already (Season 2): his meeting, which a save with the first world done brings to the hub, would take the
 * walks of the hub's parts in the middle (tools/hub-grey.mjs: she stood turned by it). He stands on his root then; his
 * meeting itself is the block pip's (tools/shot.mjs).
 */
const metPip = (s) => { s.pip = { ...s.pip, met: true }; return s; };

/**
 * The saves of the hub (WORLD-01, the part "hub" of tools/worlds.mjs, R02): the Great Tree with one artifact back - the
 * first world done, the hub not visited yet - and with two: the probe world, which stands for the second world in the
 * probe build (its place on the shelf is the forest's, src/worlds/probe/index.ts), done too.
 */
export const HUB_SAVES = {
  one: () => metPip(GROUPS.shop.save()),
  two: () => {
    const s = metPip(GROUPS.shop.save());
    s.worlds.probe = { quests: {}, final: true, starsTaken: [], flags: {}, pos: null };
    return s;
  },
};

/**
 * The sea's steps of each chain (src/worlds/sea/index.ts FRIENDS; the unit test compares): Bulk and Pantsyr end theirs
 * on a pearl in the world.
 */
export const SEA_CHAINS = { khvylia: 1, bulk: 2, pantsyr: 2, kleshnya: 1, iskorka: 1 };
/**
 * The marks of the sea done (the unit test compares with the world): the pearls in the world with their hints, the
 * tour, both cut-scenes, the five secrets, the cat's four first lines (said already: none of them breaks in later).
 */
export const SEA_DONE_FLAGS = [ CHAINS_FLAG, DROPPED_FLAG,
  'bulk_hint', 'pearl_reef', 'pantsyr_hint', 'pearl_ship', 'toured', 'story_intro', 'story_pearl',
  'ship_chest', 'bubble_lift', 'echo_shells', 'whale', 'sea_grotto', 'told_bubble', 'told_swim', 'told_wet', 'told_hold',
];

/**
 * The saves of the sea: `done` - the shop's save (the first world done) with the sea done too: its five chains, the
 * Pearl restored, every mark - the sea at magic 1 as a child sees it after its finale (the phone's measure of the world
 * alive, docs/perf.md; a walkthrough of what comes after the finale). The 20 stars of the sea's walkthrough on top.
 */
export const SEA_SAVES = {
  done: () => {
    const s = GROUPS.shop.save();
    s.stars += 20;
    s.worlds.sea = { quests: { ...SEA_CHAINS }, final: true, starsTaken: [], flags: Object.fromEntries(SEA_DONE_FLAGS.map((f) => [f, true])), pos: null };
    return s;
  },
};

/** The sea's pet, found once Bulk's chain is done (src/worlds/sea/index.ts `pet.species`; the unit test compares). */
export const SEA_PET = 'bulchik';
/** The Sweet Land's pet, found once the world is done (src/worlds/sweet/index.ts `pet.species`; the unit test compares). */
export const SWEET_PET = 'zheleyka';
/** The Sweet Land's steps of each chain (src/worlds/sweet/index.ts FRIENDS; the unit test compares). */
export const SWEET_CHAINS = { pastila: 1, imbir: 2, tyanuchka: 1, kakao: 2, polosatik: 1 };
/**
 * The marks of the Sweet Land done (the unit test compares with the world): the rubies in the world with their hints,
 * the tour, both cut-scenes, the six secrets, Imbir's room told and heard of, the pet found (PET_FLAG of src/game/pets.ts).
 */
export const SWEET_DONE_FLAGS = [ CHAINS_FLAG, DROPPED_FLAG,
  'imbir_hint', 'ruby_house', 'kakao_hint', 'ruby_mill', 'toured', 'story_intro', 'story_ruby',
  'candy_box', 'cotton_cloud', 'lemonade', 'bubble_gum', 'choco_cave', 'ginger_room', 'told_room', 'heard_room', 'pet',
];

/** The Enchanted Forest's pet: the owlet (src/worlds/forest/index.ts `pet`). */
export const FOREST_PET = 'owlet';
/** The forest's steps of each chain (src/worlds/forest/index.ts FRIENDS; the unit test compares). */
export const FOREST_CHAINS = { borovik: 1, mudrena: 2, shustrik: 1, yasen: 1, kolyuchka: 2 };
/**
 * The marks of the forest done (the unit test compares with the world): the two leaves in the world with their hints,
 * the tour, both cut-scenes, the six secrets, the pet found (PET_FLAG of src/game/pets.ts).
 */
export const FOREST_DONE_FLAGS = [ CHAINS_FLAG, DROPPED_FLAG,
  'mudrena_hint', 'leaf_hollow', 'kolyuchka_hint', 'leaf_maze', 'toured', 'story_intro', 'story_emerald',
  'cave', 'bounce', 'fireflies', 'ring', 'roots', 'hollow', 'pet',
];

/** The Sky Islands' pet: Pushok (src/worlds/sky/index.ts `pet`). */
export const SKY_PET = 'pushok';
/** The Sky Islands' steps of each chain (src/worlds/sky/index.ts FRIENDS; the unit test compares). */
export const SKY_CHAINS = { lazur: 1, gromykhalo: 1, mertsal: 2, veterok: 2, chirika: 1 };
/**
 * The marks of the Sky Islands done (the unit test compares with the world): the two rays in the world with their hints,
 * the tour, both cut-scenes, the four secrets, the pet found (PET_FLAG of src/game/pets.ts), the cat's word at an
 * island's edge said (it would sound at the pier's edge, where the ledge of PLAY-62 is).
 */
export const SKY_DONE_FLAGS = [ CHAINS_FLAG, DROPPED_FLAG,
  'mertsal_hint', 'ray_clock', 'veterok_hint', 'ray_island', 'toured', 'story_intro', 'story_star',
  'sky_chest', 'rainbow_slide', 'cloud_shapes', 'dragon_nest', 'pet', 'edge_said',
];

/** The reserve's pet: Khovrashok (src/worlds/reserve/index.ts `pet`). */
export const RESERVE_PET = 'khovrashok';
/** The reserve's steps of each chain (src/worlds/reserve/index.ts FRIENDS; the unit test compares). */
export const RESERVE_CHAINS = { burmylo: 2, leleka: 1, shustriachka: 1, povilna: 2, kovzanchyk: 2 };
/**
 * The marks of the reserve done (the unit test compares with the world): the two feathers in the world with their hints,
 * the tour, both cut-scenes, the four secrets, the pet found.
 */
export const RESERVE_DONE_FLAGS = [ CHAINS_FLAG, DROPPED_FLAG,
  'povilna_hint', 'feather_clock', 'kovzanchyk_hint', 'feather_rink', 'toured', 'story_intro', 'story_feather',
  'reserve_chest', 'aurora', 'nest_cam', 'oasis_mirage', 'pet',
];

/** The words of «Моя галявина» a child who reached the reserve has heard (src/worlds/glade/words.ts). */
export const RESERVE_GLADE_SAID = ['glade_hello_1', 'glade_hello_2', 'glade_pet'];

/**
 * A world of the registry done, as the part "episodes" of tools/worlds.mjs starts it (tools/shot.mjs E2E_WORLD_ONLY):
 * the shop's save (the first world done) with that world done too - its chains, its finale, every mark, its pet found -, so that what
 * comes after its chains (the episodes of the world, PLAY-46 and on) is due at once, nothing before it. `mute` - the
 * voice volume 0 (a walkthrough without the voice). The 20 stars of a world's walkthrough on top.
 */
export const WORLD_DONE = {
  // the reserve done today: Shustriachka's sapling stands planted and answered (stage 1 of today - an earlier day would
  // have it grown as she enters), the trail camera not asked yet, no piece of the easel found (the part "reserve-late")
  reserve: ({ mute = false } = {}) => {
    const s = GROUPS.shop.save();
    s.stars += 20;
    if (mute) s.vol.voice = 0;
    const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    s.worlds.reserve = { quests: { ...RESERVE_CHAINS }, final: true, starsTaken: [], flags: Object.fromEntries(RESERVE_DONE_FLAGS.map((f) => [f, true])), pos: null, marks: { sapling: { v: '1:ok', day } } };
    s.pets = [...new Set([...(s.pets ?? []), RESERVE_PET])];
    // she has been on «Моя галявина» long before: its cat has said hello and told of her pets, so the way in from the
    // glade brings no queue of first words that the pass walks away from (speech holds three, the oldest gives its place)
    const glade = s.worlds.glade ?? { quests: {}, final: false, starsTaken: [], flags: {}, pos: null };
    s.worlds.glade = { ...glade, flags: { ...glade.flags, ...Object.fromEntries(RESERVE_GLADE_SAID.map((k) => [`said_${k}`, true])) } };
    return s;
  },
  sweet: ({ mute = false } = {}) => {
    const s = GROUPS.shop.save();
    s.stars += 20;
    if (mute) s.vol.voice = 0;
    s.worlds.sweet = { quests: { ...SWEET_CHAINS }, final: true, starsTaken: [], flags: Object.fromEntries(SWEET_DONE_FLAGS.map((f) => [f, true])), pos: null };
    s.pets = [...new Set([...(s.pets ?? []), SWEET_PET])];
    // the bear chosen in the book: it walks after her in its world and at the Great Tree (Zheleyka's dance, PLAY-53)
    s.pet = SWEET_PET;
    return s;
  },
  // the Sky Islands done: Veterok's chain finished, so the ledge by the pier (PLAY-62) is due at once
  sky: ({ mute = false } = {}) => {
    const s = GROUPS.shop.save();
    s.stars += 20;
    if (mute) s.vol.voice = 0;
    s.worlds.sky = { quests: { ...SKY_CHAINS }, final: true, starsTaken: [], flags: Object.fromEntries(SKY_DONE_FLAGS.map((f) => [f, true])), pos: null };
    s.pets = [...new Set([...(s.pets ?? []), SKY_PET])];
    return s;
  },
  // the sea done, its pet found, every secret found (the grotto too)
  sea: ({ mute = false } = {}) => {
    const s = SEA_SAVES.done();
    if (mute) s.vol.voice = 0;
    s.worlds.sea.flags.pet = true;
    s.pets = [...new Set([...(s.pets ?? []), SEA_PET])];
    return s;
  },
  forest: ({ mute = false } = {}) => {
    const s = GROUPS.shop.save();
    s.stars += 20;
    if (mute) s.vol.voice = 0;
    s.worlds.forest = { quests: { ...FOREST_CHAINS }, final: true, starsTaken: [], flags: Object.fromEntries(FOREST_DONE_FLAGS.map((f) => [f, true])), pos: null };
    s.pets = [...new Set([...(s.pets ?? []), FOREST_PET])];
    // the owlet chosen in the book: it walks after her in its forest (its hide-and-seek in the grove, PLAY-60)
    s.pet = FOREST_PET;
    return s;
  },
};

/**
 * The final chapter at the Tree (WORLD-06, the part "tree-final" of tools/worlds.mjs, tools/tree-final.mjs): four
 * artifacts back and the fifth almost - the fairies, the forest, the sea and the Sweet Land done; the Sky Islands'
 * chains, rays, tour and secrets done, their finale not played yet (nor its cut-scene after it). Pip met; the hub's
 * tour seen and its four arches awake, so that nothing of the hub's own comes before the chapter.
 */
export function finalAlmost() {
  const s = metPip(SEA_SAVES.done());
  s.stars += 60;
  s.worlds.forest = { quests: { ...FOREST_CHAINS }, final: true, starsTaken: [], flags: Object.fromEntries(FOREST_DONE_FLAGS.map((f) => [f, true])), pos: null };
  s.worlds.sweet = { quests: { ...SWEET_CHAINS }, final: true, starsTaken: [], flags: Object.fromEntries(SWEET_DONE_FLAGS.map((f) => [f, true])), pos: null };
  s.worlds.sky = { quests: { ...SKY_CHAINS }, final: false, starsTaken: [], flags: Object.fromEntries(SKY_DONE_FLAGS.filter((f) => f !== 'story_star').map((f) => [f, true])), pos: null };
  s.worlds.hub = { quests: {}, final: false, starsTaken: [], flags: { toured: true, woke1: true, woke2: true, woke3: true, woke4: true, sea_wake: true }, pos: null };
  s.pets = [...new Set([...(s.pets ?? []), FOREST_PET, SEA_PET, SWEET_PET, SKY_PET])];
  return s;
}
/** The same with the Sky Islands' finale played: all five back, the chapter due at the next entry into the hub (the customer's save of five artifacts). */
export function finalDue() {
  const s = finalAlmost();
  s.worlds.sky.final = true;
  s.worlds.sky.flags.story_star = true;
  return s;
}
