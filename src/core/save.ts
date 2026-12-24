/**
 * Versioned local save (ARCH-07). Bump SAVE_VERSION and migrate in loadSave() when the shape changes.
 * Version 3: the part every world shares lies flat on top (the look, stars, skills, purchases, achievements,
 * settings); the progress of each world is a WorldState of its own under `worlds[<world id>]`.
 * Version 4 (LEARN-03, LEARN-15, R33): the skills of the ladder ("logic" split into four), a level the parent may fix
 * for each skill (`fixed`, in place of the one `difficulty`), the minutes played by day (`playMinutes`). The examples
 * with mistakes (`hard`, LEARN-11) came later without a new version: a save without them gets an empty list. So did the
 * counters of the achievements (PLAY-08): the run of clean solves (`clean`), the days played (`days`) and the
 * achievements whose scene was shown (`achShown`): optional, absent until first written (a save without them is read
 * as empty ones, so the saves written before them and tools/e2e-saves.mjs stay as they are), a damaged one is mended.
 * So did the pet walking after the heroine (`pet`, PLAY-09): absent until first chosen, a damaged or unknown one is none;
 * and the pets found (`pets`, PLAY-09): absent until the first find, a damaged list keeps only its ids.
 * So did the rhythm of a session (PLAY-20, PLAY-21): the minutes before a break (`breakMin`), the date of the last gift
 * of the day (`gift`) and the current session of play (`session`): optional, absent until first written, a damaged one mended.
 * So did the world where she stopped (`lastWorld`, WORLD-01, TECH-09): absent until the first entry into a world.
 * So did the potions and the compass (src/game/supplies.ts): her stock (`supplies`) and the seconds left of what acts
 * (`effects`): absent until the first purchase, a damaged count is none. So did the helpers of a task taken by day
 * (`helps`), for the parents.
 * Version 5 (Season 2, step 2; idea/proposal/season2-step2-plan-2026-11-27, part A): four skills more (`en_words`,
 * `en_phrases` and `read` from their start levels, `en_read` a late one), the subjects of the last tasks (`recent`),
 * Pip (`pip`), the notes found (`notes`), the words of the book (`words`), the parent's shares of the subjects
 * (`shares`) and English on or off (`english`). The move from version 4 only adds them: nothing of a version 4 save is
 * changed or dropped.
 * Fields this code does not know (written by a later version) are kept on every level and written back as they are.
 */
import { BALLOONS, RECENT_KEPT, SUBJECTS, isShare, isSubject, type Balloon, type PipState, type Share, type Subject } from '../s2/types';
import { isTier, type Tier } from './quality';
import { CONTROL_IDS, CONTROL_STEPS, type Controls } from './tuning';
/**
 * One world's progress. The names are those of version 2 (tools/shot.mjs reads them under `worlds.fairy`), but for
 * the chest of the first world: a secret of any world is a flag of its own in `flags`.
 */
export interface WorldState {
  quests: Record<string, number>;   // steps finished per quest (3 = shard received)
  final: boolean;                   // the world's artifact is restored (the Crystal of Light)
  starsTaken: number[];             // ids of collected world stars
  flags: Record<string, boolean>;   // the world's own one-off things by its names (the first world: `chest` is open)
  pos: [number, number] | null;     // where the heroine stood
  /**
   * The world's opening scene after the prologue (src/game/intro-wait.ts, WorldDef.introAt): 'waits' - the prologue was
   * shown and the scene waits for her at its place (a reload starts her at the spawn again and the wait anew); 'short' -
   * it was shown there, without the frames of its `without` (the book shows it so). Absent: as before the prologue.
   */
  intro?: 'waits' | 'short';
  /** The mysterious stars of the day (src/game/mystery.ts): absent until the first of them is shown; mended where read. */
  mystery?: { day: string; solved: number[]; told?: boolean };
  /**
   * The mysterious stars solved in this world over every day (src/game/explore.ts, the explorer's key): absent until
   * the first solved after the key came (then today's solved are counted in); mended where read.
   */
  mysteryTotal?: number;
  /** The finds of the collections found (src/game/collections.ts): their numbers in the world's list; mended where read. */
  found?: number[];
  /** The day (dayKey) the find of the day was taken (src/game/daily-find.ts, PLAY-26): absent until then. */
  daily?: string;
  /**
   * The finds grown again taken today (src/game/regrow.ts, PLAY-40): the day (dayKey), their numbers in the day's list,
   * whether the cat told of them; absent until the first, mended where read.
   */
  regrow?: { day: string; taken: number[]; told?: true };
  /** Who traded today (src/game/trade.ts, PLAY-28): the day (dayKey) and the characters' ids; absent until the first trade, mended where read. */
  trade?: { day: string; done: string[] };
  /**
   * The feast of the lanterns (src/game/lanterns.ts; the first world's pond): the evening of the last feast (dayKey of
   * the evening), the lanterns sent then and whether the counting question was asked then; absent until the first feast,
   * mended where read.
   */
  lanterns?: { day: string; sent: number; asked?: true };
  /**
   * The middle of a task in the world closed before its end (docs/worlds/common.md, part 2, item 8; the maze of the
   * forest: the last fork passed), by the step of its chain: the list `progress()` of src/game/worldtasks/ gave. No new
   * version: an optional field, mended where read (src/game/worldtasks/kept.ts); a task solved takes its step away.
   */
  tasks?: Record<string, number[]>;
  /** The day (dayKey) the last find of the day was taken (the hub's feathers, src/worlds/hub/feathers.ts): absent until then. */
  day?: string;
  /**
   * What she changed in this world and it keeps (PLAY-46, src/game/marks.ts): by the thing's own name in the world -
   * no world in the key, the world is the part of the save it lies in (`sign` of the Sweet Land, a flower bed of the
   * first world...) -, what it is now (`v`), the day it became so (`day`, dayKey) and whether its resident has remarked
   * it since (`told`). The book's page of what changed in the worlds reads it in every world. An optional field, no new
   * version: absent until the first; mended where read (a damaged entry is skipped, unknown ones are kept).
   */
  marks?: Record<string, { v: string; day: string; told?: true }>;
  /**
   * The babies saved in this world (PLAY-69, «Заповідник»: src/worlds/reserve/rescued.ts), their ids in the order saved;
   * they live on «Моя галявина». An optional field, no new version: absent until the first; mended where read.
   */
  rescued?: string[];
  /**
   * The cards of nature the trail camera gave in this world («Заповідник»: src/game/reserve-cards.ts), their ids in the
   * order given; the book shows them. An optional field, no new version: absent until the first; mended where read.
   */
  cards?: string[];
}
/** The stored wardrobe (`Save.wardrobe`, src/game/wardrobe.ts): ids of patterns and pairs, a colour `#rrggbb`. */
export interface WardrobeSave {
  v: number; dress?: string; shoes?: string; shoeColor?: string; owned?: string[];
  /** The new heroine's dress and hairdo (src/game/wardrobe.ts DRESSES, HAIRDOS): none - the ones she came in. */
  cut?: string; hairdo?: string;
  /** Their colour from the palette (`#rrggbb`, src/game/hero-tint.ts); none - the colour they came in. Put away when
   * another dress or hairdo is worn: each comes in its own colour. */
  cutColor?: string; hairColor?: string;
  /** The wardrobe stands at home (step 1в): things come into it. `gold` - golden stars solved since; `news` - ids given
   * and not told yet. */
  closet?: boolean; gold?: number; news?: string[];
  /** The new heroine's season things taken off in the shop (src/game/wardrobe.ts seasonWear): ids; none - all worn. */
  off?: string[];
  /** Her make-up of before it was taken out (2026-12-15): the colours (`#rrggbb`) of the lips, the eyelids and the cheeks, and
   * the powder. Read and written back as it was; nothing paints it. */
  face?: { lips?: string; shadow?: string; blush?: string; powder?: boolean };
}

export interface Save {
  v: number;                    // SAVE_VERSION; a save of a later version keeps its number (it is never lowered)
  /**
   * The era of the game the save was begun in (ERA): absent in every save of before the new heroine. Not a version of
   * the format - startNewEra, before loadSave, sets aside a save without it and the game begins anew (2026-12-12).
   */
  era?: number;
  played: boolean;
  name: string;                 // how the cat addresses the child; never leaves the customer's devices (the transfer code of PLAY-16 carries it between them, decision 2026-11-17)
  // A hairstyle of an older save stays in it, unread (TECH-14). `wings` (version 1 to 3) is unread too and written back
  // as it is: whether she wears wings, and which, is `gear.wings`.
  dress: string; hair: string; wings: boolean;
  stars: number;
  /**
   * The counters of every skill by its id; the skills and the rule that moves the counters: src/game/skills.ts.
   * `settled` (LEARN-15, the amendment of 2026-11-27): the fast climb of the skill is over - a task of it took two wrong
   * answers or more. An optional field, no new version: a save without it is still climbing.
   * `wideMiss` (LEARN-27): the tasks in breadth of the skill in a row that took two wrong answers or more, while there
   * are such. An optional field as well: a save without it has none.
   * `slow`, `held`, `need` (LEARN-15, the amendment of 2026-12-01: the time of an answer): `slow` - the clean answers in a
   * row that took long, while there are such; `held` - the level three of them took her down from, `need` - the clean
   * solves in a row the step back up to it asks for. Optional fields as well: a save without them has none.
   */
  skills: Record<string, { level: number; streak: number; tasks: number; first: number; errors: number; settled?: true; wideMiss?: number;
    slow?: number; held?: number; need?: number }>;
  /** The level the parent fixed for each skill, by its id (LEARN-15): 0 = adaptive, else 1 to 5 (levelFor keeps it within the skill's). */
  fixed: Record<string, number>;
  /**
   * The minutes played on each day (R33), by the local date `YYYY-MM-DD`; only the last 7 days are kept. Written by
   * src/game/playtime.ts (G), read by the parents' section; no reminder of a break is made of it.
   */
  playMinutes: Record<string, number>;
  /**
   * The examples of addition, take away and the composition of a number that had mistakes (LEARN-11), and the number
   * of tasks the planner gave so far (`n`): when each example comes back is counted in it. Written by
   * src/game/planner.ts, read by the parents' section; at most HARD_MAX examples.
   */
  hard: Hard;
  owned: string[];                  // the things bought in the shop (PLAY-04): kept for ever, never removed
  /** What the heroine wears, by slot (PLAY-04, PLAY-05): a thing's id of src/game/shop.ts, null = nothing there. */
  gear: Gear;
  /**
   * The favourite find on the satchel's flap (PLAY-61, src/game/satchel.ts): a kind of find, null - an empty flap. Added
   * without a new version: absent until the satchel is given; a stored value that is not a string is read as null.
   */
  satchelFind?: string | null;
  /** The colour of her wings (PLAY-05), free like the dress and the hair: the petals take it, the butterfly a tint of it. */
  wingColor: string;
  /**
   * The achievements received (PLAY-08), by id of src/game/achievements.ts: the time it came (ms, 0 = not known). Kept
   * for ever: nothing in the game removes one (only "start again" of the parents' section clears the whole save).
   */
  achievements: Record<string, number>;
  /** The achievements whose scene has been shown (PLAY-08): the others received wait for theirs. */
  achShown?: string[];
  /** The shelf of the book has been shown once (PLAY-07): the cat introduces it at the first opening only. */
  shelfSeen?: boolean;
  /**
   * The tasks solved in a row at the first try, of every skill (PLAY-08): `run` the current run, `best` the longest
   * so far. Moved by recordTask (src/game/skills.ts); a mistake ends `run` only, `best` never goes down.
   */
  clean?: { run: number; best: number };
  /**
   * The days played (PLAY-08): `n` the days counted, `last` the local date (`YYYY-MM-DD`) of the last one. A day is
   * counted at the first "Play" of a date other than `last` (noteDay, src/game/achievements.ts); `n` never goes down.
   */
  days?: { n: number; last: string };
  /**
   * The trainer of the hub (src/game/trainer.ts): `days` the days in a row she played a session to its end, `last` the
   * local date of the last one, `paid` the sessions of that day that paid their stars. Absent until the first session.
   * `drawn` (LEARN-32, src/game/board-finds.ts): the strokes of the chalk pictures drawn so far; an optional field, no
   * new version - absent is none drawn. `topics` (PLAY-41, src/game/board-finds.ts): the skills of the day's paid sessions
   * and whether the day's dew drop was given; an optional field, no new version - absent or damaged is none today.
   */
  train?: { days: number; last: string; paid: number; drawn?: number; topics?: { day: string; skills: string[]; dew?: true } };
  /**
   * The pet walking after the heroine (PLAY-09): an id of src/game/pets.ts, null or absent = none. Which pets are found
   * is `pets` below (and, for a save written before it, the flag `pet` of each pet's own world).
   */
  pet?: string | null;
  /**
   * The species of the pets found (PLAY-09), in the order found: written by the find (markFound, src/game/pets.ts) in
   * whatever world it was made. The world's own done mark stays its flag `pet` (`worlds[<id>].flags.pet`, R22). Absent
   * until the first find; ids of a later version are kept.
   */
  pets?: string[];
  /**
   * The minutes of play after which the cat offers a break (PLAY-20, R33), chosen by the parent: one of BREAK_CHOICES,
   * 0 = off. Absent = BREAK_DEFAULT; a damaged value is BREAK_DEFAULT too.
   */
  breakMin?: number;
  /**
   * The time of day in the worlds, chosen by the parent (the customer's «4 - да», 2026-12-08): 'clock' - the morning, the
   * evening and the night by the device's clock (src/game/daytime.ts); 'day' - always the day. Absent = 'clock'; a damaged
   * value is dropped (no new version: an older game keeps it as an unknown field).
   */
  daytime?: 'clock' | 'day';
  /**
   * The night (the day of its evening) and the morning (its day) the cat's word of the time of day was said for
   * (src/game/daytime-words.ts): absent until the first; a damaged day is dropped (no new version).
   */
  daytimeSaid?: { night?: string; morning?: string };
  /**
   * The seasons of the worlds, chosen by the parent (WORLD-31, docs/worlds/seasons.md): 'clock' - by the device's
   * calendar (src/game/season.ts); 'summer' - always the summer. Absent = 'clock'; a damaged value is dropped (no new version).
   */
  season?: 'clock' | 'summer';
  /**
   * The map of the year (WORLD-31): `stickers` - the requests of a season done, keyed `<world>:<season>`; `said` - the
   * places whose season the cat greeted, keyed the same; `customs` - the cards of the customs met (src/game/year-map.ts),
   * keyed by the card's id. Absent until the first; a damaged key is dropped (no new version).
   */
  year?: { stickers?: Record<string, true>; said?: Record<string, true>; customs?: Record<string, true> };
  /**
   * The amulet «Колесо року» (WORLD-31 step 3, src/game/amulet.ts): true once given at the Tree after the final chapter -
   * the stones at the arches choose the season a world is entered in. Absent until then; any other value is dropped.
   */
  amulet?: true;
  /**
   * The board's homework (src/game/homework.ts, the customer's plan of 2026-12-11): the skill the cat advised on a day
   * (`advice`, kept for that day), the last day a session of it was played to its end (`done`) and the rare pieces of a
   * home given for a run of days at the board (`given`, in their order; they are in `parts` too) and the day of the last
   * (`givenDay`: one a day). Absent until the first
   * advice; a damaged part is dropped (no new version).
   */
  homework?: { advice?: { day: string; skill: string }; done?: string; given?: string[]; givenDay?: string };
  /**
   * The home of her family on the glade (src/game/family-day.ts): the counts as the day began, to praise what she did
   * since, and what was said that day. Absent until the first day with it; a damaged one is dropped (no new version).
   */
  family?: { day: string; star: number; crops: number; finds: number; steps: number; n?: number; ok?: number; praised?: true; supper?: true; board?: true };
  /**
   * What mum and dad remember beyond a day (src/game/family-day.ts): the great deeds already counted (`seen`: a world
   * passed, a picture put together), the newest of them not yet praised (`due`) and who praised last. Absent until the
   * first day with it - what was done before is then counted and never praised; a damaged one is dropped (no new version).
   */
  familyLog?: { seen: string[]; due?: string; last?: 'mom' | 'dad' };
  /**
   * The last day that began at home (src/game/home-day.ts): the journey to go on in from the door, whether mum and dad
   * have greeted her that morning, and whether it was the first day of the game. Optional, no new version.
   */
  home?: { day: string; onward?: string; greeted?: true; first?: true };
  /**
   * The controls the parent chose (PLAY-22, src/core/tuning.ts `applyControls`): the heroine's speed, the camera's
   * distance, the joystick's size, the camera's turn - each "less", "normal" or "more". Absent = every one "normal";
   * a damaged step is "normal" (dropped), a control of a later version is kept as it is.
   */
  controls?: Controls;
  /**
   * The cat's sparkles (src/game/guide-rule.ts, the parents' section, the customer's word of 2026-11-27): as the world
   * has them, always, or only when asked by a tap on the cat. Absent or damaged = as the world has them.
   */
  hints?: HintsChoice;
  /**
   * The free pass between the worlds (the parents' section, the explorer's key, docs/worlds/hub.md «Какая арка
   * открыта»): on - the next arch wakes with the artifact alone, as before the key; absent or off - with the artifact
   * and half the world explored (src/game/explore.ts). Anything but true is off.
   */
  freeArches?: boolean;
  /**
   * The world she was in last (WORLD-01, TECH-09; the hub too): "Continue" opens it, through the gate of worlds
   * (src/main.ts). Written at every entry into a world. Absent, or a world this build does not have: the default world.
   * Progress, not the device's: the transfer code carries it, "Start again" clears it. Anything but a word is absent.
   */
  lastWorld?: string;
  /** The potions and the compass she has, by id (src/game/shop.ts SUPPLIES): how many of each. Progress: carried by the code. */
  supplies?: Record<string, number>;
  /** The finds she may spend, by kind (src/game/stash.ts, PLAY-26): apart from the book's `ws.found`. Progress: carried by the code. */
  stash?: Record<string, number>;
  /**
   * The gifts of tasks for «Моя галявина» (PLAY-65, src/game/gifts.ts): `parts` - how many of each beautiful piece of the
   * building she was ever given (it only grows: what she may still put is that less what stands on the plot, counted by
   * the place); `seeds` - the seeds of the garden beds in her hands (planting takes one); `giftsDue` - the cards of a
   * gift still to come. Absent until the first; a count that is not whole and above 0 is dropped, an unknown kind kept.
   * Progress: carried by the code.
   */
  parts?: Record<string, number>;
  seeds?: Record<string, number>;
  giftsDue?: number;
  /** The finds bought in the shop today (src/game/findshop.ts, PLAY-40): the day (dayKey), how many, whether the cat told of the tab; absent until the first, mended where read. */
  findBuy?: { day: string; n: number; said?: true };
  /**
   * The recipes of the cauldron she has brewed at least once (src/game/cauldron.ts, the page «Рецепти» of the book), by id,
   * in the order brewed. Absent in a save from before it: none yet - what was brewed before shows as a silhouette until
   * it is brewed again. Progress: carried by the code.
   */
  brewed?: string[];
  /**
   * The garden by the Tree (src/game/garden.ts, part C3 of the cauldron): a bed a world - the day it was sown and the
   * fruits picked of that sowing. Absent: no bed sown yet. Progress: carried by the code.
   */
  garden?: Record<string, { planted: string; picked: number }>;
  /** The treats each pet has had (src/game/pets.ts, PLAY-27), by its id: its tricks follow from it. Progress: carried by the code. */
  treats?: Record<string, number>;
  /**
   * What acts now, by effect (src/game/supplies.ts): the seconds of play left. Kept, so that a reload or a break does
   * not take away a minute she paid for.
   */
  effects?: Record<string, number>;
  /**
   * The helpers of a task taken (src/game/helpers.ts), by local date (`YYYY-MM-DD`) and helper: how many; under the key
   * `hint` - the free hints «Підкажи» asked for (2026-12-01; a save without it has none). Only the last seven days are
   * kept; the parents' section shows their sum. Absent until the first one taken.
   */
  helps?: Record<string, Record<string, number>>;
  /**
   * The last answers of every skill (src/game/answers.ts, the parents' report): per skill at most ANSWERS_KEPT, the
   * oldest first - the type of the task, whether it was right at the first try with no helper (`ok`), the ms from the
   * task shown to the right answer (absent for a task in the world), its day, and `p` when the answer was right but took
   * long (1) or was out of the measure (2: the page was hidden, or the time ran to its ceiling) - src/game/answers.ts
   * `paceOf`. Absent until the first one.
   */
  answers?: Record<string, SkillAnswer[]>;
  /**
   * The skills of the last tasks recorded (src/game/skills.ts `recordTask`), the oldest first, at most RECENT_SKILLS_KEPT:
   * a replay (src/game/planner.ts `weakest`, LEARN-16) does not give the skill of the task just before, and of skills
   * alike the one played longest ago. Absent until the first task. An optional field, no new version.
   */
  recentSkills?: string[];
  /**
   * The skill each place replayed last (a character of a world, `<world>:<id>`; Pip's request, `pip`): its next replay is
   * of another skill when it has one (LEARN-16). An optional field, no new version.
   */
  replayed?: Record<string, string>;
  /**
   * The funny word problems played last (LEARN-41, src/s3/riddle-log.ts), the oldest first, at most RIDDLE_LOG_KEPT: the
   * story, its day, the wrong answers, the ms to the right one, and `x` when she closed it with its cross. For the
   * parents' report only (the customer's word of 2026-12-06: «строка об историях в отчёте родителей — делать»): a story
   * closed changes no level, star or choice of the tasks (R44). Absent until the first one. An optional field, no new
   * version; a field of an entry a later version adds is kept.
   */
  riddleLog?: RiddleNote[];
  /**
   * The examples of addition and take away given since the last one with the cat's own answer to check (src/game/cat-check.ts).
   * Absent until the first. An optional field, no new version; a damaged one is dropped.
   */
  catCheck?: number;
  /**
   * The funny word problem of the day (PLAY-63, src/game/riddle-day.ts): the day it was offered, its story, and how it
   * ended - solved, or put off (✕ on its card, or the problem closed); no end while it is still to be played that day.
   * A day later than today (the clock turned back) gives no second one. Absent until the first. An optional field, no
   * new version; a damaged one is dropped (the next calm moment offers the problem of today).
   */
  riddleDay?: RiddleDayMark;
  /**
   * The catch-up with the cat (src/game/cat-race.ts): the day it asked by itself, the day of the stars, played to its end
   * once. An optional field, no new version; what is damaged is dropped.
   */
  catRace?: CatRaceMark;
  /** The jelly trampoline of the Sweet Land (src/worlds/sweet/jelly.ts): the same marks as the catch-up's, kept the same way. */
  jelly?: CatRaceMark;
  /** The chase with the dolphin of the sea (src/worlds/sea/dolphin.ts): the same marks as the catch-up's, kept the same way. */
  dolphin?: CatRaceMark;
  /** The leap «Хто далі» of the Sky Islands (src/worlds/sky/leap.ts): the catch-up's marks and the farthest leap, whole metres; mended where read. */
  leap?: LeapMark;
  /**
   * Her own record in the games of motion (src/game/records.ts; the customer's «подходит» of 2026-12-20): by play, the best
   * number - the catches of the catch-up with the cat and of the dolphin (fewer is better), the highest bounces one after
   * another on the jelly, the rings of a flight of the flower and of the leaf. Absent until the first play ends. An optional
   * field, no new version: a number that is not a whole one from 0 to 999 is dropped, an unknown play kept as it is.
   */
  records?: Partial<Record<'cat' | 'jelly' | 'dolphin' | 'flower' | 'leaf', number>>;
  /**
   * The schools of the worlds (src/game/school.ts; the customer's «школу пробуем на море» of 2026-12-11): by world id,
   * the days a lesson there was played to its end (the seals of the report card, the last SEAL_DAYS_KEPT), the lessons
   * played to their end, the cards of the world's nature given, in their order. Absent until the first lesson. An optional
   * field, no new version: a damaged world's mark is mended (a damaged day or card dropped, a damaged count 0).
   */
  school?: Record<string, SchoolMark>;
  /**
   * The stories of the funny word problems she has solved (PLAY-63, the page «Розв'язані задачки» of the book): story -
   * how many times, in the order first solved. Read again in the book with no reward. Absent until the first. An
   * optional field, no new version; an entry that is not a story with a whole count above 0 is dropped, an id of a
   * story struck out later is kept (the book does not show it).
   */
  riddlesSolved?: Record<string, number>;
  /**
   * What the book of treasures has shown her (src/ui/book-new.ts): a key a thing of a tab - `ach:<id>`, `find:<world>:<n>`,
   * … - written when its tab and page are open. What the game holds and the book has not shown yet is new: the button of
   * the book and the tab carry a dot, and the book opens where it lies. Absent until the book first opens with it, which
   * takes in all she has quietly. An optional field, no new version; what is not text is dropped.
   */
  bookSeen?: string[];
  /** The hand that shows how to walk has been shown, or a finger has touched the screen already (src/ui/ghost-hand.ts): never again. An optional field, no new version. */
  tipHand?: true;
  /**
   * The stages of the kinds of the pack of the logic tasks (LEARN-33, src/game/skills.ts `stageOf`): per kind, the
   * steps she has climbed - two steps a stage. Kept by the kind, not by the skill: the sticks are given by two skills
   * and have one ladder. Absent or without a kind: its first stage. An optional field, no new version; a kind this
   * build does not know (a later version's) is kept.
   */
  stages?: Record<string, number>;
  /**
   * The answers by local date and skill (src/game/answers.ts): how many (`n`), right at the first try (`ok`), the ms of
   * those timed (`ms`, over `k` of them). The last DAYS_KEPT days only. Absent until the first one.
   */
  skillDays?: Record<string, Record<string, SkillDay>>;
  /**
   * LEGACY, the deal of the day is gone (2026-12-15), read and written back as it was: `took` - the day its thing was bought at the deal's price (no other deal that
   * day), `said` - the day the cat told of it in the shop (once a day). Dates `YYYY-MM-DD`; absent until first written.
   */
  deal?: { took?: string; said?: string };
  /**
   * The thing each pet wears (src/game/shop.ts `equipPet`, decision of 2026-11-20): an id of PET_ITEMS bought (in
   * `owned`), null - none. Absent until the first one put on.
   */
  petGear?: { cat?: string | null; fawn?: string | null; owlet?: string | null; bulchik?: string | null };
  /**
   * The heroine's wardrobe (src/game/wardrobe.ts, the customer 2026-12-10): the pattern of her dress and the pair of shoes
   * she wears, the colour of the shoes, the patterns and pairs given. Absent - the plain dress and the white shoes she
   * always had. A wardrobe of a later version (`v` above 1) is neither read nor written.
   */
  wardrobe?: WardrobeSave;
  /** The local date (`YYYY-MM-DD`) of the last gift of the day (PLAY-21): one star at the first launch of a new date. */
  gift?: string;
  /**
   * The current session of play (PLAY-20, R56; src/game/session.ts): `min` its minutes, `last` the time (ms) of its last
   * counted frame - a gap of 30 minutes or more starts it again, a reload does not -, `quiet` the minute of the session
   * before which no break is offered (after one declined). Not `playMinutes`: those are by day, for the parents.
   */
  session?: SessionTime;
  /**
   * The subjects of the last tasks the planner counts (version 5, layout §4.3), the oldest first: at most RECENT_KEPT.
   * The shares of the subjects are counted over them.
   */
  recent: Subject[];
  /** Pip (version 5): met or not, the pieces of his map found, the colour of his cap. */
  pip: PipState;
  /** The notes for reading found (version 5, part D2), by id, in the order found; ids of a later version are kept. */
  notes: string[];
  /** The words of the talking book she has met (version 5, part H), by id of WORDS in src/s2/types.ts, in the order met. */
  words: string[];
  /** The parent's share of each subject (version 5, layout §4.4): x0.5, x1 or x1.5; a subject of a later version is kept. */
  shares: Record<Subject, Share>;
  /** English is on (version 5, layout §4.4): off - no English task, Pip flies away, no golden stars. On by default. */
  english: boolean;
  /**
   * The numbers the child's class counts within, as the parent last chose them (src/game/skills.ts `applyBand`): shown in the
   * parents' section. Absent until chosen. An optional field, no new version.
   */
  band?: 10 | 20;
  vol: { music: number; sfx: number; voice: number };
  // Graphics quality (TECH-04); a save without them gets the defaults.
  tier: Tier;                       // the tier the session runs on now, the next launch starts from it
  launches: number;                 // page loads counted so far: every tenth tries a tier higher
  pinTier: Tier | null;             // fixed by the parent; null = automatic
  /** The progress of every world played, by world id; a world gets its state on first use (worldState). */
  worlds: Record<string, WorldState>;
}

/**
 * The worn things. A version 3 save written before the shop has none: it gets the defaults (the petal wings she has
 * always had), and a stored one missing a slot gets that slot's default. No new version: the fields are added.
 */
export interface SessionTime { min: number; last: number; quiet: number }

/** The minutes the parent may choose before a break (R33); 0 = off. */
/** The stored choice of the controls: the known ones with a known step, the unknown ones (a later version's) as they are. */
function controlsOf(v: unknown): Controls {
  const out: Record<string, unknown> = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out as Controls;
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
    if (!(CONTROL_IDS as string[]).includes(k)) out[k] = x;
    else if ((CONTROL_STEPS as readonly unknown[]).includes(x)) out[k] = x;
  }
  return out as Controls;
}
export const BREAK_CHOICES: readonly number[] = [0, 10, 15, 20, 30];
/** The minutes before a break of a save that has not chosen (Q8: 20). */
export const BREAK_DEFAULT = 20;
/** The parent's choices of the cat's sparkles (Save.hints): as the world has them, always, only when asked. */
export const HINTS = ['world', 'always', 'asked'] as const;
export type HintsChoice = (typeof HINTS)[number];

/** A stored gear may still carry `side` (the satchel, taken out 2026-12-15): it is read and written back as it was, nothing wears it. */
export interface Gear { head: string | null; wand: string | null; wings: string | null; trail: string | null }

/**
 * One example with mistakes: `k` the example (`add:8+5`, `sub:13-6`, `missing:3+?=7`), `l` the level it was given on,
 * `e` the wrong answers in it so far, `c` the clean solves since its last mistake, `at` the number of the task it was
 * last given as (of `Hard.n`).
 */
/**
 * One answer of a skill (Save.answers): the type of its task, right at the first try (1) or not (0), its ms, its day;
 * `p` - a right answer that took long (1) or was out of the measure (2); absent - in time, or not judged by the time.
 */
export interface SkillAnswer { t: string; ok: 0 | 1; ms?: number; d: string; p?: 1 | 2 }
/** A funny word problem played (Save.riddleLog): its story, its day, the wrong answers, the ms to the right one, closed. */
export interface RiddleNote { id: string; d: string; w: number; ms?: number; x?: 1 }
/** The school of a world (Save.school): the days sealed, the lessons played, the cards given. */
export interface SchoolMark { days: string[]; lessons: number; cards: string[] }
/** The catch-up with the cat (Save.catRace). */
export interface CatRaceMark { asked?: string; paid?: string; played?: true }
/** The leap of the sky (Save.leap): the catch-up's marks and the farthest leap she made (whole metres, 1…99). */
export interface LeapMark extends CatRaceMark { best?: number }
/** The problem of the day (Save.riddleDay): its day, its story, solved or put off. */
export interface RiddleDayMark { day: string; id: string; end?: 'solved' | 'later' }
/** The answers of a skill on one day (Save.skillDays): how many, right at the first try, the ms of the `k` timed ones. */
export interface SkillDay { n: number; ok: number; ms: number; k: number }
/** Most answers kept per skill; most days kept (src/game/answers.ts). */
export const ANSWERS_KEPT = 20, SKILL_DAYS_KEPT = 14;
/** Most skills kept in the ring of the last tasks (Save.recentSkills). */
export const RECENT_SKILLS_KEPT = 10;
/** Most funny word problems kept in the log of the parents' report (Save.riddleLog). */
export const RIDDLE_LOG_KEPT = 20;
/** A name of a skill as a save keeps it: lower-case letters and the underscore (a later version's skill is kept as well). */
const SKILL_NAME = /^[a-z][a-z_]*$/;

const whole = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;
/** The answers of a save mended: per skill an array of answers of the right shape, the last ANSWERS_KEPT. */
function answersOf(v: unknown): Record<string, SkillAnswer[]> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  return Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, list]) => Array.isArray(list)).map(([skill, list]) => [skill,
    (list as unknown[]).flatMap((a): SkillAnswer[] => {
      if (!a || typeof a !== 'object') return [];
      const { t, ok, ms, d, p } = a as Record<string, unknown>;
      if (typeof t !== 'string' || (ok !== 0 && ok !== 1) || typeof d !== 'string' || !DAY.test(d)) return [];
      return [{ t, ok, d, ...(whole(ms) ? { ms } : {}), ...(p === 1 || p === 2 ? { p } : {}) }];
    }).slice(-ANSWERS_KEPT)]));
}
/** The log of the funny word problems mended (Save.riddleLog): the last RIDDLE_LOG_KEPT entries of a sound story and day. */
function riddleLogOf(v: unknown): RiddleNote[] {
  return (Array.isArray(v) ? v : []).flatMap((e): RiddleNote[] => {
    if (!isObject(e)) return [];
    const { id, d, w, ms, x, ...later } = e;
    if (typeof id !== 'string' || !/^[a-z][a-z0-9_]*$/.test(id) || typeof d !== 'string' || !DAY.test(d)) return [];
    return [{ ...later, id, d, w: whole(w) ? w : 0, ...(whole(ms) ? { ms } : {}), ...(x === 1 ? { x: 1 as const } : {}) }];
  }).slice(-RIDDLE_LOG_KEPT);
}
/** The days of the answers mended: a day keyed by its date, each skill's counts whole; the last SKILL_DAYS_KEPT days. */
function skillDaysOf(v: unknown): Record<string, Record<string, SkillDay>> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  const days = Object.entries(v as Record<string, unknown>).filter(([day, by]) => DAY.test(day) && by && typeof by === 'object' && !Array.isArray(by))
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).slice(-SKILL_DAYS_KEPT);
  return Object.fromEntries(days.map(([day, by]) => [day, Object.fromEntries(Object.entries(by as Record<string, unknown>).flatMap(([skill, c]) => {
    if (!c || typeof c !== 'object') return [];
    const { n, ok, ms, k } = c as Record<string, unknown>;
    return whole(n) && whole(ok) && whole(ms) && whole(k) && ok <= n && k <= n ? [[skill, { n, ok, ms, k }]] : [];
  }))]));
}

export interface HardExample { k: string; l: number; e: number; c: number; at: number }
export interface Hard { n: number; list: HardExample[] }
/** The most examples with mistakes a save keeps (LEARN-11: the whole save stays under 20 KB after 500 tasks). */
export const HARD_MAX = 20;

export const SAVE_VERSION = 5;
/**
 * The era of the game: 2 since the new heroine became the only one (the customer, 2026-12-12: «от старой игры ничего не
 * сохраняем - игра начнется с начала - лишние сохранения не рассматриваем»). A save without it is of the old game.
 */
export const ERA = 2;
/** The colour the petals always had: a save written before the colour could be chosen gets it. No new version. */
export const WING_COLOR = '#d8f6ff';
const KEY = 'amw-save';
/** The skills a fresh save counts: the ids of src/game/skills.ts (save.test.ts checks that the two lists agree). */
/** The pets a save may choose: the ids of PETS of src/game/pets.ts (save.test.ts checks that the two lists agree). */
const PET_IDS = ['fawn', 'owlet', 'bulchik', 'zheleyka', 'pushok', 'khovrashok'];
const SKILL_IDS = ['count', 'add', 'sub', 'compare', 'series', 'pattern', 'memory', 'classify', 'compose', 'en_words', 'en_phrases', 'read'];
/** The lowest level of a skill whose ladder does not start at 1 (LEVELS of src/game/skills.ts; save.test.ts compares). */
const FIRST_LEVEL: Record<string, number> = { compose: 3 };
/**
 * The level a skill starts at when it is not its lowest (START of src/game/skills.ts; save.test.ts compares): she already
 * learns English, so words and phrases start at 2, and reading at 3 (PROPOSAL §3) - each may still go down to 1.
 */
const START_LEVEL: Record<string, number> = { compose: 3, en_words: 2, en_phrases: 2, read: 3 };
/** The highest level of every skill before the numbers to 100: what versions 3 and 4 knew, their moves keep within it. */
const TOP_LEVEL = 5;
/**
 * The highest level a parent's fixed level may be: the top of the ladder to 100 (LEARN-44, TOP_100 of
 * src/game/skills.ts; save.test.ts compares). A skill of the ladder to 20 plays a level fixed above its own top as that
 * top (`withinLevels`), and the level of a skill is read as it is stored: a game of before (main up to LEARN-44) reads a
 * fixed 6-8 as adaptive and plays a level 6-8 as its 5.
 */
const FIXED_TOP = 8;
const firstLevel = (id: string) => FIRST_LEVEL[id] ?? 1;
const startLevel = (id: string) => START_LEVEL[id] ?? firstLevel(id);
/** The skills version 3 counted together as "logic": a version 3 save gives each of them a copy of its counters (R01). */
const LOGIC_SPLIT = ['series', 'pattern', 'memory', 'classify'];
/** Saves of versions 1 and 2 knew one world: their progress belongs to it. */
const FIRST_WORLD = 'fairy';
/** The fields of a world's progress (worldState fills the ones a stored world lacks). */
const WORLD_FIELDS = ['quests', 'final', 'starsTaken', 'flags', 'pos'] as const;
/**
 * The fields of a version 1 or 2 save that are a world's progress; the rest of it is the shared part.
 * `chestOpen` (the chest of the first world) becomes the world's flag `chest`.
 */
const OLD_WORLD_FIELDS = ['quests', 'final', 'starsTaken', 'chestOpen', 'pos'] as const;
/** The flag the first world keeps its chest in; a version 1 or 2 save and an early version 3 one name it `chestOpen`. */
const CHEST_FLAG = 'chest';

export function defaultSave(): Save {
  return {
    v: SAVE_VERSION, era: ERA, played: false, name: '', dress: '#ff7eb6', hair: '#8a5a3a', wings: true,
    stars: 0,
    skills: Object.fromEntries(SKILL_IDS.map((s) => [s, { level: startLevel(s), streak: 0, tasks: 0, first: 0, errors: 0 }])),
    fixed: Object.fromEntries(SKILL_IDS.map((s) => [s, 0])), playMinutes: {}, hard: { n: 0, list: [] },
    owned: [], gear: { head: null, wand: null, wings: 'wings_petals', trail: null }, wingColor: WING_COLOR, achievements: {},
    recent: [], pip: { met: false, pieces: [], cap: 'purple' }, notes: [], words: [],
    shares: Object.fromEntries(SUBJECTS.map((k) => [k, 1])) as Record<Subject, Share>, english: true,
    vol: { music: 0.5, sfx: 0.8, voice: 1 },
    tier: 2, launches: 0, pinTier: null,
    worlds: {},
  };
}

/** The progress of a world nobody has played yet. */
export function defaultWorld(): WorldState {
  return { quests: {}, final: false, starsTaken: [], flags: {}, pos: null };
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
/** A stored object to spread over its defaults; anything else adds nothing. */
const part = (x: unknown): Record<string, unknown> => (isObject(x) ? x : {});

/**
 * The state of world `id` in the save, created on first use. A stored state missing a field gets it from
 * defaultWorld() in place, so the same object is returned every time (g.ws holds it for the whole session)
 * and the fields it does not know stay in it.
 */
export function worldState(s: Save, id: string): WorldState {
  const fresh = defaultWorld();
  const w = isObject(s.worlds[id]) ? s.worlds[id] : (s.worlds[id] = fresh);
  for (const k of WORLD_FIELDS) {
    if (w[k] === undefined || (w[k] === null && fresh[k] !== null)) (w as unknown as Record<string, unknown>)[k] = fresh[k];
  }
  return w;
}

/*
 * Backups (TECH-11), each the stored text as it was:
 * - `amw-save-v<N>`: a save of version N before it is moved to this version; written once, never over an existing one;
 * - `amw-save-prev`: the save read without an error at the last launch (copied by loadSave, before the game writes);
 * - `amw-save-damaged`: a save that could not be read, before the game writes over it.
 * A save that cannot be read (broken, or of a version this code does not know: 0, 2.5) is restored from `prev`, then
 * from `v<N>`, the newest version first; `prev` is written only by a save read without an error. No save at all is
 * not an error: it is a new player, or "start again" (clearSave removes the backups too).
 */
const PREV = `${KEY}-prev`;
const DAMAGED = `${KEY}-damaged`;
const versionKey = (v: number) => `${KEY}-v${v}`;
/** Where a save that cannot be read is restored from, in this order: prev, then v4, v3, v2, v1. */
const RESTORE_FROM = [PREV, ...Array.from({ length: SAVE_VERSION - 1 }, (_, i) => versionKey(SAVE_VERSION - 1 - i))];

/** Where the save of the old game is set aside by startNewEra, once: no button reads it, clearSave removes it. */
export const OLD_GAME = `${KEY}-old`;
/** Whether a stored text is a save of this era (a JSON object with `era` of ERA or later). */
function ofThisEra(text: string | null): boolean {
  const s = text === null ? null : parse(text);
  return !!s && typeof s.era === 'number' && s.era >= ERA;
}

/**
 * The game begins anew for a save of the old game (one without `era`): run before loadSave, at the launch. The save's
 * text is set aside in amw-save-old (once: an existing one is never written over), and the save and every backup of
 * the old game (amw-save-prev, -v<N>, -damaged, -before-code: any amw-save* not of this era) are removed - otherwise
 * loadSave's restore after a read error would bring the old progress back. A save of this era, and no save at all,
 * change nothing. loadSave, the moves of versions 1-5 and their backups stay as they are: this is a step before them.
 * Returns whether the old game was set aside.
 */
export function startNewEra(): boolean {
  try {
    const text = localStorage.getItem(KEY);
    if (text !== null && ofThisEra(text)) return false;
    const old: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k !== null && k !== OLD_GAME && (k === KEY || k.startsWith(`${KEY}-`)) && !ofThisEra(localStorage.getItem(k))) old.push(k);
    }
    if (!old.length) return false;
    if (text !== null && localStorage.getItem(OLD_GAME) === null) keep(OLD_GAME, text);
    for (const k of old) localStorage.removeItem(k);
    return text !== null;
  } catch { return false; }   // storage unavailable: loadSave starts fresh anyway
}

/** Writes a backup; a full or refused storage must not keep the game from loading. */
function keep(key: string, text: string) {
  try { localStorage.setItem(key, text); } catch { /* storage unavailable */ }
}

/** A save as stored, of any version: its fields hold whatever the text holds. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Stored = { v: number; [field: string]: any };

/** The stored save behind a text, or null when it cannot be read: no JSON, or not an object with a numeric version. */
function parse(text: string): Stored | null {
  try {
    const s: unknown = JSON.parse(text);
    return isObject(s) && typeof s.v === 'number' ? s as Stored : null;
  } catch { return null; }
}

export function loadSave(): Save {
  cleared = false;
  const d = defaultSave();
  try {
    const text = localStorage.getItem(KEY);
    if (text === null) return d;      // a new player, or "start again": the backups are not used
    const s = parse(text);
    const read = s && fromStored(s, d);
    if (s && read) {
      keep(PREV, text);
      try {
        if (s.v < SAVE_VERSION && localStorage.getItem(versionKey(s.v)) === null) keep(versionKey(s.v), text);
      } catch { /* storage unavailable */ }
      return read;
    }
    // Not to be read: broken JSON, no numeric version, or a version this code does not know (0, 2.5). The text is
    // kept, the save comes back from a backup, and amw-save-prev keeps the save of the last launch read without an error.
    keep(DAMAGED, text);
    for (const key of RESTORE_FROM) {
      const backup = localStorage.getItem(key);
      const b = backup === null ? null : parse(backup);
      const out = b && fromStored(b, d);
      if (out) return out;
    }
  } catch { /* private mode: start fresh */ }
  return d;
}

/**
 * An early version 3 world state, or the world progress of a version 1 or 2 save, with `chestOpen`: the chest becomes
 * the flag `chest` (the field is dropped, the other flags stay).
 */
function chestToFlag(w: Record<string, unknown>): Record<string, unknown> {
  const { chestOpen, ...rest } = w;
  const flags = part(rest.flags);
  return { ...rest, flags: chestOpen === true ? { ...flags, [CHEST_FLAG]: true } : flags };
}

/**
 * A version 1 or 2 save in the shape of version 3: the world's progress moves from the top into worlds.fairy (the chest
 * as its flag), the rest (and any field this code does not know) stays on top: the look, the stars, the skills, the
 * settings. Version 1 (the one-quest slice) has no skills, volume or difficulty - the defaults; its `stage`, the stage
 * of its single quest, maps onto none of the quests that followed: the story starts again, all else is kept (the text
 * stays in amw-save-v1).
 */
function fromV2(s: Stored): Stored {
  const common = { ...s };
  const world: Record<string, unknown> = {};
  for (const k of OLD_WORLD_FIELDS) { if (k in common) world[k] = common[k]; delete common[k]; }
  if (s.v === 1) delete common.stage;
  return { ...common, v: 3, worlds: { [FIRST_WORLD]: { ...defaultWorld(), ...chestToFlag(world) } } };
}

const count = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0;
/**
 * The examples with mistakes as stored, or an empty list: a damaged entry is dropped, the others are kept as they are
 * (at most HARD_MAX of them, with any field this code does not know), a damaged count starts again from the last task
 * an example names.
 */
function hardOf(x: unknown): Hard {
  const h = part(x);
  const list = (Array.isArray(h.list) ? h.list as unknown[] : []).filter((e): e is HardExample => isObject(e)
    && typeof e.k === 'string' && e.k.length > 0 && e.k.length <= 24 && count(e.l) && count(e.e) && count(e.c) && count(e.at))
    .slice(0, HARD_MAX);
  const last = Math.max(0, ...list.map((e) => e.at + 1));
  return { ...h, n: count(h.n) && h.n >= last ? h.n : last, list };
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/**
 * The achievements as stored. A damaged field is none; an id with a damaged time is kept with time 0, so a damaged
 * value never takes a received achievement away (R51). A list of ids (the shape first proposed) gives each time 0.
 */
function achievementsOf(x: unknown): Record<string, number> {
  if (Array.isArray(x)) return Object.fromEntries(x.filter((id): id is string => typeof id === 'string' && id.length > 0).map((id) => [id, 0]));
  return Object.fromEntries(Object.entries(part(x)).map(([id, at]) => [id, typeof at === 'number' && Number.isFinite(at) && at >= 0 ? at : 0]));
}
/** The run of clean solves as stored: a damaged count is 0, and the best is never below the current run. */
function cleanOf(x: unknown): NonNullable<Save['clean']> {
  const c = part(x);
  const run = count(c.run) ? c.run : 0;
  return { ...c, run, best: Math.max(run, count(c.best) ? c.best : 0) };
}
/** The trainer's days as stored: a damaged date is none (and no day in a row), a damaged count 1 when a date is known. */
function trainOf(x: unknown): NonNullable<Save['train']> {
  const t = part(x);
  const last = typeof t.last === 'string' && DAY.test(t.last) ? t.last : '';
  // the strokes of the pictures (LEARN-32) stay whatever the date: a damaged count is none, absent stays absent
  const drawn = t.drawn === undefined ? {} : { drawn: count(t.drawn) ? t.drawn : 0 };
  // the day's topics (PLAY-41): kept when whole (a day, a list of skills), else dropped - none played today
  const tp = part(t.topics), whole = typeof tp.day === 'string' && DAY.test(tp.day) && Array.isArray(tp.skills) && tp.skills.every((k) => typeof k === 'string');
  const topics = whole ? { topics: { day: tp.day as string, skills: [...tp.skills as string[]], ...(tp.dew === true ? { dew: true as const } : {}) } } : {};
  if (!last) return { days: 0, last: '', paid: 0, ...drawn, ...topics };
  return { days: count(t.days) && t.days > 0 ? t.days : 1, last, paid: count(t.paid) ? t.paid : 0, ...drawn, ...topics };
}
/** The days played as stored: a damaged count is 0 (1 when a last day is known), a damaged date is none. */
function daysOf(x: unknown): NonNullable<Save['days']> {
  const d = part(x);
  const last = typeof d.last === 'string' && DAY.test(d.last) ? d.last : '';
  return { ...d, n: Math.max(count(d.n) ? d.n : 0, last ? 1 : 0), last };
}

const amount = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0;
/** The session as stored: a damaged number is 0 (a damaged `last` starts the session again at its next frame). */
/** A record of numbers by id: only the finite numbers `keep` agrees to; anything that is not such a record is empty. */
function countsOf(x: unknown, keep: (n: number) => boolean): Record<string, number> {
  if (!isObject(x)) return {};
  return Object.fromEntries(Object.entries(x).filter((e): e is [string, number] => typeof e[1] === 'number' && Number.isFinite(e[1]) && keep(e[1])));
}

function sessionOf(x: unknown): SessionTime {
  const t = part(x);
  return { ...t, min: amount(t.min) ? t.min : 0, last: amount(t.last) ? t.last : 0, quiet: amount(t.quiet) ? t.quiet : 0 };
}

/** A level within the levels of skill `id`; anything but a number gives its start level. */
function levelOf(id: string, x: unknown) {
  return typeof x === 'number' && Number.isFinite(x) ? Math.min(TOP_LEVEL, Math.max(firstLevel(id), Math.round(x))) : startLevel(id);
}

/**
 * A version 3 save in the shape of version 4 (its text stays in amw-save-v3). "logic" is split (R01): each of the four
 * skills it counted gets a copy of its counters, the level within that skill's own; the field itself is not kept.
 * The one difficulty for all becomes the level fixed for each skill, within its own levels (0, adaptive, stays 0).
 * The skills and the fields this code does not know stay as they are.
 */
function fromV3(s: Stored): Stored {
  const { difficulty, ...rest } = s;
  const skills = { ...part(s.skills) };
  const logic = skills.logic;
  delete skills.logic;
  if (isObject(logic)) {
    for (const id of LOGIC_SPLIT) if (!isObject(skills[id])) skills[id] = { ...logic, level: levelOf(id, logic.level) };
  }
  const fix = [1, 2, 3].includes(difficulty) ? difficulty as number : 0;
  return { ...rest, v: 4, skills, fixed: Object.fromEntries(LOGIC_ERA.map((id) => [id, fix && levelOf(id, fix)])) };
}
/** The skills of version 4: the ones a version 3 difficulty is fixed for (the skills of version 5 come with nothing fixed). */
const LOGIC_ERA = SKILL_IDS.slice(0, 9);

/**
 * A version 4 save in the shape of version 5 (its text stays in amw-save-v4): only the version moves. The fields of
 * version 5 it lacks - the four skills, `recent`, `pip`, `notes`, `words`, `shares`, `english` - come from the
 * defaults below (fromStored), each read as absent; nothing of it is changed or dropped.
 */
function fromV4(s: Stored): Stored {
  return { ...s, v: 5 };
}

/** A list of ids as stored: its strings that are not empty, each once, in their order; anything but a list is none. */
const idsOf = (x: unknown): string[] => (Array.isArray(x) ? [...new Set(x.filter((id): id is string => typeof id === 'string' && id !== ''))] : []);
/**
 * Pip as stored: met only when true, the pieces whole numbers each once; the cap is purple, the only colour there is.
 * The fields of step 3 are read when present, a damaged one dropped (as if it had not happened yet): the grandpa met
 * only when true, the stories a list of ids, a day a day (dayKey), the balloon a colour there is.
 */
function pipOf(x: unknown): PipState {
  const p = part(x);
  const pieces = Array.isArray(p.pieces) ? [...new Set((p.pieces as unknown[]).filter((n): n is number => Number.isInteger(n) && (n as number) >= 0))] : [];
  const out: PipState = { ...p, met: p.met === true, pieces, cap: 'purple' };
  const day = (v: unknown) => (typeof v === 'string' && DAY.test(v) ? v : undefined);
  const set = <K extends keyof PipState>(k: K, v: PipState[K] | undefined) => { if (v === undefined) delete out[k]; else out[k] = v; };
  if ('grandpa' in p) set('grandpa', isObject(p.grandpa) ? { ...p.grandpa, met: p.grandpa.met === true } : undefined);
  if ('stories' in p) set('stories', idsOf(p.stories));
  if ('told' in p) set('told', idsOf(p.told));
  if ('storyDay' in p) set('storyDay', isObject(p.storyDay) ? Object.fromEntries(Object.entries(p.storyDay).filter(([, v]) => day(v))) as Record<string, string> : undefined);
  if ('home' in p) set('home', day(p.home));
  if ('visit' in p) set('visit', day(p.visit));
  if ('balloon' in p) set('balloon', (BALLOONS as readonly unknown[]).includes(p.balloon) ? p.balloon as Balloon : undefined);
  return out;
}
/** The shares as stored: a known subject with no known step is "as it is" (1); a subject of a later version is kept. */
function sharesOf(x: unknown): Record<Subject, Share> {
  const s = part(x);
  return { ...s, ...Object.fromEntries(SUBJECTS.map((k) => [k, isShare(s[k]) ? s[k] : 1])) } as Record<Subject, Share>;
}

/** The save of this version a stored save holds; null for a version this code does not read (a save not to be read). */
function fromStored(s: Stored, d: Save): Save | null {
  // Each older version is moved one version up, the oldest first: 1 and 2 to 3, then 3 to 4, then 4 to 5.
  if (s.v === 2 || s.v === 1) s = fromV2(s);
  if (s.v === 3) s = fromV3(s);
  if (s.v === 4) s = fromV4(s);
  else if (!(s.v >= SAVE_VERSION)) return null;
  // v5 and later: whatever is stored wins over the defaults, a later version keeps its number, and the worlds
  // (the ones of this version and any other) stay as they are; worldState fills a played world's gaps.
  const worlds = isObject(s.worlds) ? s.worlds : {};
  // Version 3 kept the first world's chest as `chestOpen` before it had flags (never published: a test device).
  const first = worlds[FIRST_WORLD];
  if (isObject(first) && 'chestOpen' in first) worlds[FIRST_WORLD] = chestToFlag(first);
  const out = { ...d, ...s, skills: { ...d.skills, ...part(s.skills) }, vol: { ...d.vol, ...part(s.vol) },
    gear: { ...d.gear, ...part(s.gear) }, fixed: { ...d.fixed, ...part(s.fixed) }, playMinutes: part(s.playMinutes), hard: hardOf(s.hard), worlds,
    achievements: achievementsOf(s.achievements),
    // version 5: each read as stored, a damaged one mended; absent (a save moved from version 4) - none yet, English on
    recent: (Array.isArray(s.recent) ? (s.recent as unknown[]).filter(isSubject) : []).slice(-RECENT_KEPT),
    pip: pipOf(s.pip), notes: idsOf(s.notes), words: idsOf(s.words), shares: sharesOf(s.shares), english: s.english !== false } as Save;
  // The counters of the achievements, when stored (absent: none yet); a damaged one is mended, not dropped.
  if (s.satchelFind !== undefined) out.satchelFind = typeof s.satchelFind === 'string' ? s.satchelFind : null;
  if (s.clean !== undefined) out.clean = cleanOf(s.clean);
  if (s.days !== undefined) out.days = daysOf(s.days);
  if (s.train !== undefined) out.train = trainOf(s.train);
  // The pet chosen, when stored: anything but the id of a known pet is none.
  if (s.pet !== undefined) out.pet = typeof s.pet === 'string' && PET_IDS.includes(s.pet) ? s.pet : null;
  // The pets found, when stored: a damaged list keeps only its ids, each once (an unknown one is a later version's).
  if (s.pets !== undefined) out.pets = Array.isArray(s.pets) ? [...new Set((s.pets as unknown[]).filter((id): id is string => typeof id === 'string' && id !== ''))] : [];
  // The rhythm of a session (PLAY-20, PLAY-21), when stored: a damaged choice is the default, a damaged date none.
  if (s.controls !== undefined) out.controls = controlsOf(s.controls);
  // The world where she stopped: a world this build does not know is kept (a later version's), a damaged one dropped.
  if (s.lastWorld !== undefined && !(typeof s.lastWorld === 'string' && s.lastWorld !== '')) delete out.lastWorld;
  // The stock and the effects: only whole counts above zero and seconds above zero are kept (an unknown id too).
  if (s.supplies !== undefined) out.supplies = countsOf(s.supplies, (n) => Number.isInteger(n) && n > 0);
  if (s.stash !== undefined) out.stash = countsOf(s.stash, (n) => Number.isInteger(n) && n > 0);
  // the gifts of tasks (PLAY-65): whole counts above zero; the cards due a whole number above zero, else none
  if (s.parts !== undefined) out.parts = countsOf(s.parts, (n) => Number.isInteger(n) && n > 0);
  if (s.seeds !== undefined) out.seeds = countsOf(s.seeds, (n) => Number.isInteger(n) && n > 0);
  if (s.giftsDue !== undefined && !(Number.isInteger(s.giftsDue) && (s.giftsDue as number) > 0)) delete out.giftsDue;
  if (s.brewed !== undefined) out.brewed = idsOf(s.brewed);
  // a bed kept only with a day it was sown and a whole count picked (0-5); anything else dropped
  if (s.garden !== undefined) {
    out.garden = Object.fromEntries(Object.entries(isObject(s.garden) ? s.garden : {}).filter(([, b]) => isObject(b) && typeof b.planted === 'string' && DAY.test(b.planted))
      .map(([w, b]) => { const p = (b as { picked?: unknown }).picked; return [w, { planted: (b as { planted: string }).planted, picked: Number.isInteger(p) && (p as number) >= 0 && (p as number) <= 5 ? p as number : 0 }]; }));
  }
  if (s.treats !== undefined) out.treats = countsOf(s.treats, (n) => Number.isInteger(n) && n > 0);
  if (s.effects !== undefined) out.effects = countsOf(s.effects, (n) => n > 0);
  // The deal of the day: its two dates, each kept only when it is a date.
  if (s.deal !== undefined) {
    const d = isObject(s.deal) ? s.deal : {};
    out.deal = Object.fromEntries(['took', 'said'].filter((k) => typeof d[k] === 'string' && DAY.test(d[k] as string)).map((k) => [k, d[k]]));
  }
  // The things the pets wear: per pet an id or null; anything else is dropped (shop.ts petWorn checks the id itself).
  if (s.petGear !== undefined) {
    const g = isObject(s.petGear) ? s.petGear : {};
    out.petGear = Object.fromEntries(['cat', 'fawn', 'owlet', 'bulchik'].filter((k) => g[k] === null || (typeof g[k] === 'string' && g[k] !== '')).map((k) => [k, g[k]]));
  }
  // The wardrobe (src/game/wardrobe.ts): not an object - none; of a later version - kept as it is; of version 1 - its ids
  // and its colour kept when they are text, the lists of the given ones, of the news and of the season things taken off
  // their texts, each once (unknown ids stay: a later version's); the wardrobe at home only `true`, the golden stars a
  // positive whole number; the fields of a later version kept.
  if (s.wardrobe !== undefined) {
    const w = s.wardrobe;
    if (!isObject(w) || typeof w.v !== 'number') delete out.wardrobe;
    else if (w.v !== 1) out.wardrobe = w as unknown as WardrobeSave;
    else {
      const text = (v: unknown) => (typeof v === 'string' && v !== '' ? v : undefined);
      const kept: WardrobeSave = { ...w, v: 1 };
      for (const k of ['dress', 'shoes', 'shoeColor'] as const) { const v = text(w[k]); if (v === undefined) delete kept[k]; else kept[k] = v; }
      const ids = (v: unknown) => (Array.isArray(v) ? [...new Set((v as unknown[]).filter((id): id is string => typeof id === 'string' && id !== ''))] : []);
      if ('owned' in w) kept.owned = ids(w.owned);
      if ('news' in w) { kept.news = ids(w.news); if (!kept.news.length) delete kept.news; }
      if ('off' in w) { kept.off = ids(w.off); if (!kept.off.length) delete kept.off; }
      if ('closet' in w && w.closet !== true) delete kept.closet;
      if ('gold' in w && !(Number.isInteger(w.gold) && (w.gold as number) > 0)) delete kept.gold;
      if ('face' in w) {
        const face: Record<string, unknown> = isObject(w.face) ? { ...w.face } : {};
        for (const k of ['lips', 'shadow', 'blush']) { const v = text(face[k]); if (v === undefined) delete face[k]; else face[k] = v; }
        if (face.powder !== true) delete face.powder;
        if (Object.keys(face).length) kept.face = face; else delete kept.face;
      }
      out.wardrobe = kept;
    }
  }
  // The answers of the skills and their days (src/game/answers.ts): what is not one of theirs is dropped.
  if (s.answers !== undefined) out.answers = answersOf(s.answers);
  // The ring of the last skills and the last replay of each place (LEARN-16): names of skills only, the last of the ring.
  // The band of the numbers the parent chose (src/game/skills.ts applyBand): 10 or 20, anything else is forgotten.
  if (s.band !== undefined) { if (s.band === 10 || s.band === 20) out.band = s.band; else delete out.band; }
  if (s.recentSkills !== undefined) {
    out.recentSkills = (Array.isArray(s.recentSkills) ? (s.recentSkills as unknown[]) : [])
      .filter((x): x is string => typeof x === 'string' && SKILL_NAME.test(x)).slice(-RECENT_SKILLS_KEPT);
  }
  if (s.replayed !== undefined) {
    out.replayed = Object.fromEntries(Object.entries(isObject(s.replayed) ? s.replayed : {})
      .filter(([place, skill]) => place !== '' && typeof skill === 'string' && SKILL_NAME.test(skill))) as Record<string, string>;
  }
  // The log of the funny word problems: an entry with its story and day, the counts whole; the rest of a damaged one
  // dropped, the fields of a later version kept as they are.
  if (s.riddleLog !== undefined) out.riddleLog = riddleLogOf(s.riddleLog);
  if (s.catCheck !== undefined) { if (Number.isInteger(s.catCheck) && (s.catCheck as number) >= 0) out.catCheck = s.catCheck; else delete out.catCheck; }
  // The stories solved: an id of a story, a whole count above 0; anything else is dropped.
  if (s.riddlesSolved !== undefined) {
    out.riddlesSolved = Object.fromEntries(Object.entries(isObject(s.riddlesSolved) ? s.riddlesSolved : {})
      .filter(([id, n]) => /^[a-z][a-z0-9_]*$/.test(id) && Number.isInteger(n) && (n as number) > 0)) as Record<string, number>;
  }
  // The problem of the day: a sound day and story, its end one of the two; anything else is dropped.
  if (s.riddleDay !== undefined) {
    const m = isObject(s.riddleDay) ? s.riddleDay : {};
    if (typeof m.day === 'string' && DAY.test(m.day) && typeof m.id === 'string' && /^[a-z][a-z0-9_]*$/.test(m.id) && (m.end === undefined || m.end === 'solved' || m.end === 'later')) {
      out.riddleDay = { day: m.day, id: m.id, ...(m.end ? { end: m.end } : {}) };
    } else delete out.riddleDay;
  }
  // The catch-up with the cat: sound days and the mark of a run played.
  if (s.catRace !== undefined) {
    const m = isObject(s.catRace) ? s.catRace : {};
    const day = (v: unknown) => (typeof v === 'string' && DAY.test(v) ? v : undefined);
    const asked = day(m.asked), paid = day(m.paid);
    const kept: CatRaceMark = { ...(asked ? { asked } : {}), ...(paid ? { paid } : {}), ...(m.played === true ? { played: true as const } : {}) };
    if (Object.keys(kept).length) out.catRace = kept; else delete out.catRace;
  }
  // The jelly trampoline: the same marks as the catch-up's.
  if (s.jelly !== undefined) {
    const m = isObject(s.jelly) ? s.jelly : {};
    const day = (v: unknown) => (typeof v === 'string' && DAY.test(v) ? v : undefined);
    const asked = day(m.asked), paid = day(m.paid);
    const kept: CatRaceMark = { ...(asked ? { asked } : {}), ...(paid ? { paid } : {}), ...(m.played === true ? { played: true as const } : {}) };
    if (Object.keys(kept).length) out.jelly = kept; else delete out.jelly;
  }
  // The chase with the dolphin of the sea: the same marks as the catch-up's.
  if (s.dolphin !== undefined) {
    const m = isObject(s.dolphin) ? s.dolphin : {};
    const day = (v: unknown) => (typeof v === 'string' && DAY.test(v) ? v : undefined);
    const asked = day(m.asked), paid = day(m.paid);
    const kept: CatRaceMark = { ...(asked ? { asked } : {}), ...(paid ? { paid } : {}), ...(m.played === true ? { played: true as const } : {}) };
    if (Object.keys(kept).length) out.dolphin = kept; else delete out.dolphin;
  }
  // The leap of the sky: the same marks as the catch-up's and the farthest leap, a whole number of metres.
  if (s.leap !== undefined) {
    const m = isObject(s.leap) ? s.leap : {};
    const day = (v: unknown) => (typeof v === 'string' && DAY.test(v) ? v : undefined);
    const asked = day(m.asked), paid = day(m.paid);
    const best = typeof m.best === 'number' && Number.isInteger(m.best) && m.best >= 1 && m.best <= 99 ? m.best : undefined;
    const kept: LeapMark = { ...(asked ? { asked } : {}), ...(paid ? { paid } : {}), ...(m.played === true ? { played: true as const } : {}), ...(best ? { best } : {}) };
    if (Object.keys(kept).length) out.leap = kept; else delete out.leap;
  }
  // Her records in the games of motion: whole numbers from 0 to 999, by play; the rest dropped.
  if (s.records !== undefined) {
    const m = isObject(s.records) ? s.records : {};
    const kept: Record<string, number> = {};
    for (const [k, v] of Object.entries(m)) if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 999) kept[k] = v;
    if (Object.keys(kept).length) out.records = kept as Save['records']; else delete out.records;
  }
  // The schools of the worlds: each world's mark mended - only sound days (each once, in order, the last 30) and ids
  if (s.school !== undefined) {
    out.school = Object.fromEntries(Object.entries(isObject(s.school) ? s.school : {}).filter(([w]) => /^[a-z][a-z0-9_]*$/.test(w)).map(([w, x]) => {
      const m = isObject(x) ? x : {};
      const days = [...new Set((Array.isArray(m.days) ? m.days as unknown[] : []).filter((d): d is string => typeof d === 'string' && DAY.test(d)))].sort().slice(-30);
      const cards = [...new Set((Array.isArray(m.cards) ? m.cards as unknown[] : []).filter((c): c is string => typeof c === 'string' && /^[a-z][a-z0-9_]*$/.test(c)))];
      return [w, { days, lessons: count(m.lessons) ? m.lessons : 0, cards }];
    }));
  }
  // The stages of the kinds of the pack: whole steps above zero (a damaged one is the first stage again).
  if (s.stages !== undefined) out.stages = countsOf(s.stages, (n) => Number.isInteger(n) && n > 0);
  if (s.skillDays !== undefined) out.skillDays = skillDaysOf(s.skillDays);
  // The helpers taken by day: a day keyed by its date, its counts whole and above zero; anything else is dropped.
  if (s.helps !== undefined) {
    out.helps = Object.fromEntries(Object.entries(isObject(s.helps) ? s.helps : {})
      .filter(([day]) => DAY.test(day))
      .map(([day, counts]) => [day, countsOf(counts, (n) => Number.isInteger(n) && n > 0)]));
  }
  if (s.hints !== undefined) { if (HINTS.includes(s.hints)) out.hints = s.hints; else delete out.hints; }
  if (s.freeArches !== undefined) { if (s.freeArches === true) out.freeArches = true; else delete out.freeArches; }
  if (s.breakMin !== undefined) out.breakMin = BREAK_CHOICES.includes(s.breakMin) ? s.breakMin : BREAK_DEFAULT;
  if (s.daytime !== undefined) { if (s.daytime === 'clock' || s.daytime === 'day') out.daytime = s.daytime; else delete out.daytime; }
  if (s.daytimeSaid !== undefined) out.daytimeSaid = daytimeSaidOf(s.daytimeSaid);
  if (s.season !== undefined) { if (s.season === 'clock' || s.season === 'summer') out.season = s.season; else delete out.season; }
  if (s.year !== undefined) out.year = yearOf(s.year);
  if (s.amulet !== undefined) { if (s.amulet === true) out.amulet = true; else delete out.amulet; }
  if (s.homework !== undefined) out.homework = homeworkOf(s.homework);
  if (s.family !== undefined) { const f = familyOf(s.family); if (f) out.family = f; else delete out.family; }
  if (s.familyLog !== undefined) { const f = familyLogOf(s.familyLog); if (f) out.familyLog = f; else delete out.familyLog; }
  if (s.home !== undefined) { const h = homeOf(s.home); if (h) out.home = h; else delete out.home; }
  if (s.gift !== undefined) out.gift = typeof s.gift === 'string' && DAY.test(s.gift) ? s.gift : '';
  if (s.session !== undefined) out.session = sessionOf(s.session);
  if (s.shelfSeen !== undefined) out.shelfSeen = s.shelfSeen === true;
  if (s.tipHand === true) out.tipHand = true;
  if (s.bookSeen !== undefined) out.bookSeen = Array.isArray(s.bookSeen) ? [...new Set((s.bookSeen as unknown[]).filter((k): k is string => typeof k === 'string'))] : [];
  if (s.achShown !== undefined) out.achShown = Array.isArray(s.achShown) ? (s.achShown as unknown[]).filter((id): id is string => typeof id === 'string') : [];
  // A damaged quality field must not switch the automatic lowering off (main.ts lowers only with pinTier null).
  if (!isTier(out.tier)) out.tier = d.tier;
  if (out.pinTier !== null && !isTier(out.pinTier)) out.pinTier = null;
  // A damaged fixed level of a skill is adaptive again.
  for (const id of SKILL_IDS) {
    const f = out.fixed[id];
    if (!Number.isInteger(f) || f < 0 || f > FIXED_TOP) out.fixed[id] = 0;
  }
  // A damaged list of purchases must not break the shop: only the ids it holds are kept.
  // A damaged wing colour gives the petals their old one.
  if (typeof out.wingColor !== 'string' || !/^#[0-9a-f]{6}$/i.test(out.wingColor)) out.wingColor = d.wingColor;
  if (!Array.isArray(out.owned)) out.owned = [];
  else out.owned = out.owned.filter((id) => typeof id === 'string');
  return out;
}

/**
 * Set by clearSave, until the next loadSave. "Start again" clears the save and reloads the page, and the game saves
 * itself on the way out (pagehide, a hidden page): without this the reload wrote the old progress straight back.
 */
let cleared = false;

export function storeSave(s: Save) {
  if (cleared) return;
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ }
}
/**
 * Forgets the save and every backup of it ("amw-save*"), so that no later read error brings the old progress back;
 * nothing is stored again until the game is loaded anew (the caller reloads the page).
 */
export function clearSave() {
  cleared = true;
  try { localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
  try {
    const backups: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k !== null && k.startsWith(`${KEY}-`)) backups.push(k);
    }
    for (const k of backups) localStorage.removeItem(k);
  } catch { /* storage unavailable */ }
}

/** The day's mark of the home (`family`), as read: a day and four whole counts, the two flags; anything else - none. */
export function familyOf(v: unknown): Save['family'] {
  if (!isObject(v) || typeof v.day !== 'string' || !DAY.test(v.day)) return undefined;
  const n = (x: unknown) => (Number.isInteger(x) && (x as number) >= 0 ? (x as number) : 0);
  const out: NonNullable<Save['family']> = { day: v.day, star: n(v.star), crops: n(v.crops), finds: n(v.finds), steps: n(v.steps) };
  if (v.n !== undefined) out.n = n(v.n);
  if (v.ok !== undefined) out.ok = n(v.ok);
  if (v.praised === true) out.praised = true;
  if (v.supper === true) out.supper = true;
  if (v.board === true) out.board = true;
  return out;
}

/** The home's memory beyond a day (`familyLog`), as read: ids of great deeds, the one due, who praised last. */
export function familyLogOf(v: unknown): Save['familyLog'] {
  if (!isObject(v) || !Array.isArray(v.seen)) return undefined;
  const out: NonNullable<Save['familyLog']> = { seen: [...new Set(v.seen.filter((x): x is string => typeof x === 'string'))] };
  if (typeof v.due === 'string' && out.seen.includes(v.due)) out.due = v.due;
  if (v.last === 'mom' || v.last === 'dad') out.last = v.last;
  return out;
}

/** The last morning at home (`home`), as read: a day, a world's id to go on in, the two flags; anything else - none. */
export function homeOf(v: unknown): Save['home'] {
  if (!isObject(v) || typeof v.day !== 'string' || !DAY.test(v.day)) return undefined;
  const out: NonNullable<Save['home']> = { day: v.day };
  if (typeof v.onward === 'string' && /^[a-z]+$/.test(v.onward)) out.onward = v.onward;
  if (v.greeted === true) out.greeted = true;
  if (v.first === true) out.first = true;
  return out;
}

/**
 * The board's homework (`homework`), as read: an advice with a day and a skill's id, a day of the form YYYY-MM-DD, the
 * given pieces as ids without repeats; anything else is dropped.
 */
export function homeworkOf(v: unknown): NonNullable<Save['homework']> {
  const out: NonNullable<Save['homework']> = {}, o = isObject(v) ? v : {};
  const a = isObject(o.advice) ? o.advice : null;
  if (a && typeof a.day === 'string' && DAY.test(a.day) && typeof a.skill === 'string' && /^[a-z_]+$/.test(a.skill)) out.advice = { day: a.day, skill: a.skill };
  if (typeof o.done === 'string' && DAY.test(o.done)) out.done = o.done;
  if (typeof o.givenDay === 'string' && DAY.test(o.givenDay)) out.givenDay = o.givenDay;
  if (Array.isArray(o.given)) out.given = [...new Set((o.given as unknown[]).filter((k): k is string => typeof k === 'string' && /^[a-z]+$/.test(k)))];
  return out;
}

/** The map of the year (`year`), as read: only keys `<world>:<season>` (the customs': a card's id) set to true are kept. */
export function yearOf(v: unknown): NonNullable<Save['year']> {
  const o = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>, out: NonNullable<Save['year']> = {};
  for (const k of ['stickers', 'said', 'customs'] as const) {
    const m = o[k];
    if (typeof m !== 'object' || m === null) continue;
    const form = k === 'customs' ? /^[a-z][a-z0-9_]*$/ : /^[a-z][a-z0-9]*:(winter|spring|summer|autumn)$/;
    out[k] = Object.fromEntries(Object.entries(m as Record<string, unknown>)
      .filter(([key, on]) => on === true && form.test(key))
      .map(([key]) => [key, true as const]));
  }
  return out;
}

/** The cat's word of the time of day said (`daytimeSaid`), as read: only a day of the form YYYY-MM-DD is kept. */
export function daytimeSaidOf(v: unknown): { night?: string; morning?: string } {
  const out: { night?: string; morning?: string } = {}, o = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>;
  for (const k of ['night', 'morning'] as const) { const d = o[k]; if (typeof d === 'string' && DAY.test(d)) out[k] = d; }
  return out;
}
