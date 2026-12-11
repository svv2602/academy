/**
 * Skills and levels (ARCH-01, LEARN-03, LEARN-15, LEARN-17): what a task trains, the difficulty of the next one and the
 * adaptive rule. The counters live in the save (src/core/save.ts, `save.skills[<skill id>]`, the parent's fixed levels
 * in `save.fixed`); this file is the rule that reads and moves them. The child never sees a "level".
 */
import { RECENT_SKILLS_KEPT, type Save } from '../core/save';
import { noteAnswer, paceOf } from './answers';
import { isLogicType, type LogicType, type TaskType } from './tasks/types';
import { packStages } from './pack';

/**
 * The skills of the ladder (docs/11-learning.md); "logic" of version 3 saves is split into series, pattern, memory,
 * classify. Season 2 (save version 5, PROPOSAL §3): English words by ear, English phrases and commands, an English word
 * read, reading in Ukrainian.
 */
export type SkillId = 'count' | 'add' | 'sub' | 'compare' | 'series' | 'pattern' | 'memory' | 'classify' | 'compose' | 'attention' | 'assemble'
  | 'en_words' | 'en_phrases' | 'en_read' | 'read'
  // Season 3: the funny word problems (LEARN-41, src/game/tasks/riddle.ts), «Задачі»
  | 'problems'
  // the school of the sea (src/game/tasks/measure.ts): metres, litres, kilograms, «Міри»
  | 'measure'
  // the time of the reserve (src/game/tasks/clock.ts), «Час»
  | 'time';
/** Every skill, in the order the parents' section lists them. */
export const SKILLS: readonly SkillId[] = ['count', 'add', 'sub', 'compare', 'series', 'pattern', 'memory', 'classify', 'compose', 'attention', 'assemble',
  'en_words', 'en_phrases', 'en_read', 'read', 'problems', 'measure', 'time'];
/**
 * The skills that are no field of a fresh save, until their first task is recorded: attention ("find the differences",
 * LEARN-18) and assembling a picture (the puzzle, LEARN-19) are played from the second world on; an English word read
 * opens only at level 3 of English words (`isOpen`).
 */
export const LATE_SKILLS: readonly SkillId[] = ['attention', 'assemble', 'en_read', 'problems', 'measure', 'time'];
/** The skills of Season 2: none of them has a task yet in step 2's first wave (the parents' rows come with part P). */
export const SEASON2_SKILLS: readonly SkillId[] = ['en_words', 'en_phrases', 'en_read', 'read'];
/**
 * The skills to show for this save: every one, but a late one or one of Season 2 with no task played yet - a row of
 * zeroes for a child who has not played it says nothing.
 */
export const shownSkills = (s: Save): SkillId[] => SKILLS.filter((k) => !(LATE_SKILLS.includes(k) || SEASON2_SKILLS.includes(k)) || (s.skills[k]?.tasks ?? 0) > 0);
/** The counters of one skill, as the save keeps them. */
export type SkillStat = Save['skills'][string];

/**
 * Numbers to 100 (LEARN-44; the customer's «2 - ок» of 2026-12-06: in this season, after the funny word problems): the
 * numerical skills go on to levels 6-8 - 6 round tens (30 + 40), 7 to 100 without crossing a ten (34 + 5, 34 + 20), 8
 * crossing it (38 + 7, 45 - 8). Their numbers are drawn as tens and ones (a strip and dots, ./taskviews/tens.ts), not as
 * things. The skills of the ladder to 20 stop at TOP_20.
 */
export const TENS_SKILLS: readonly SkillId[] = ['count', 'add', 'sub', 'compare', 'series', 'compose'];
/** The top of the ladder to 20 - and of every skill that has no numbers to 100. */
export const TOP_20 = 5;
/** The top of the ladder to 100. */
export const TOP_100 = 8;
/**
 * Whether the ladder reaches levels 6-8 (LEARN-44). Shut until the answer on them is typed in digits (LEARN-29, the
 * second claim of the part; the lead's word of 2026-12-06): the generators and the shows play those levels, a save
 * keeps them (src/core/save.ts), but no rule of the levels, no parent and no harder example takes a skill above TOP_20.
 */
export const TENS_OPEN = true;

/**
 * The levels each skill has on the ladder (R38): 1 to 5, but the composition of a number, which starts at level 3 (it
 * has no levels 1 and 2); with the numbers to 100 open (`open`), the numerical skills up to TOP_100. Every generator
 * plays every level of its skill (docs/11-learning.md, the ladder).
 */
export function levelsWith(open: boolean): Readonly<Record<SkillId, readonly [min: number, max: number]>> {
  const top = open ? TOP_100 : TOP_20;
  return {
    count: [1, top], add: [1, top], sub: [1, top], compare: [1, top], series: [1, top],
    pattern: [1, 5], memory: [1, 5], classify: [1, 5], compose: [3, top], attention: [1, 5], assemble: [1, 5],
    en_words: [1, 5], en_phrases: [1, 5], en_read: [1, 5], read: [1, 5], problems: [1, 5], measure: [1, 5], time: [1, 5],
  };
}
export const LEVELS = levelsWith(TENS_OPEN);

/**
 * The level a skill starts at, when it is not its lowest (PROPOSAL §3): she already learns English, so words and phrases
 * start at 2, and reading at 3; unlike the composition of a number (whose lowest is 3) each may go down to 1.
 */
export const START: Readonly<Partial<Record<SkillId, number>>> = { compose: 3, en_words: 2, en_phrases: 2, read: 3 };
/** The level skill `k` starts at. */
export const startLevel = (k: SkillId) => START[k] ?? LEVELS[k][0];

/** Whether the tasks of a skill may be given: an English word read opens at level 3 of English words; the rest always. */
export const isOpen = (s: Save, k: SkillId) => k !== 'en_read' || levelFor(s, 'en_words') >= 3;

/**
 * The counters of a skill as the save has them, or fresh ones at its start level: a late skill (LATE_SKILLS) is no
 * field of a save until its first task is recorded (`recordTask` writes it) - an optional key, no new version.
 */
export function statOf(s: Save, skill: SkillId): SkillStat {
  return s.skills[skill] ?? { level: startLevel(skill), streak: 0, tasks: 0, first: 0, errors: 0 };
}

/**
 * «Рахунок у межах: 10 / 20» (the parents' section, Season 3, LEARN-43; the customer 2026-12-06 11:11: «11 - ок»): the numbers
 * the child's class counts within, as the parent knows them. A new game starts every skill on its first level, and a
 * skill gets a task or two a world: the numbers of the class are reached slowly. The band lifts the numerical
 * skills once to the level of those numbers, by their generators: within 10 - level 3 (addition and take away to 10,
 * counting 7-10, comparing to 10, a row of 1..10); within 20 - level 4 (to 20 without crossing the ten, counting 11-15,
 * comparing in digits to 20, the neighbours of a number to 20). Level 5 (crossing the ten) the quick climb gives after
 * one clean solve. A level above the band is not lowered, a level the parent fixed is left as it is: the band fixes
 * nothing, the rule of levels goes on from there.
 */
export const BAND_SKILLS: readonly SkillId[] = ['count', 'add', 'sub', 'compare', 'series'];
export const BAND_LEVEL: Readonly<Record<10 | 20, number>> = { 10: 3, 20: 4 };
export function applyBand(s: Save, band: 10 | 20) {
  for (const skill of BAND_SKILLS) {
    const k = (s.skills[skill] ??= statOf(s, skill));
    if (k.level < BAND_LEVEL[band]) { k.level = withinLevels(skill, BAND_LEVEL[band]); k.streak = 0; }
  }
  s.band = band;
}

/** A level brought within the skill's own levels. */
export function withinLevels(skill: SkillId, level: number) {
  const [min, max] = LEVELS[skill];
  return Math.min(max, Math.max(min, level));
}

/**
 * Difficulty for the next task of a skill: the level the parent fixed for this skill (brought within its levels: a
 * "1" fixed for every skill is a 3 for the composition of a number), or the adaptive level when none is fixed (0).
 */
export function levelFor(s: Save, skill: SkillId) {
  const fixed = s.fixed[skill];
  return withinLevels(skill, typeof fixed === 'number' && fixed > 0 ? fixed : statOf(s, skill).level);
}

/**
 * The level of a skill for a task played in the world (LEARN-44): its level, never above the ladder to 20 - the world's
 * own things (the nuts by the tracks, the hands of a clock, the clouds of a bridge, a lock) are counted to 20; the
 * numbers to 100 are drawn as strips on the panel. The tasks in the world that a conversation gives get it there
 * (src/game/dialogue.ts); the ones a world starts itself read it here.
 */
export const worldLevel = (s: Save, skill: SkillId) => Math.min(levelFor(s, skill), TOP_20);

/**
 * The tasks in breadth (LEARN-27, decision Q18): the kinds of example a skill gives beside its usual one once the
 * child solves the usual ones of its top level cleanly - other examples within the same numbers, not larger numbers.
 * When they are given, and which of them: src/game/wide.ts. How they are counted: `recordTask`.
 */
export const WIDE = { add: ['sum3', 'chain', 'exprs'], sub: ['gap', 'chain', 'story'] } as const satisfies Partial<Record<SkillId, readonly TaskType[]>>;
/**
 * The logic tasks of the pack (LEARN-33, src/logic/): the kinds each logic skill gives in breadth, by the same rule -
 * on its top level, with a run of clean solves. They are given only while the pack is here (src/game/pack.ts), and the
 * sticks by two skills. How hard a task of a kind is goes by the kind's own stage (`stageOf`), not by the skill's level.
 */
export const WIDE_PACK = { series: ['seq'], pattern: ['rowfix', 'matrix', 'sticks'], classify: ['figcount', 'latin'], assemble: ['sticks'] } as const satisfies Partial<Record<SkillId, readonly LogicType[]>>;
/** Whether a task of this type is one in breadth, whatever skill gave it. */
export const isWide = (type: string | undefined): boolean => type !== undefined && (isLogicType(type) || Object.values(WIDE).some((kinds: readonly string[]) => kinds.includes(type)));

/** The steps of a stage of a kind of the pack: two clean solves of the kind in a row are a stage. */
export const STAGE_STEPS = 2;
/** The steps she has climbed in a kind (a damaged count is none). */
const stepsOf = (s: Pick<Save, 'stages'>, kind: string) => { const n = s.stages?.[kind]; return Number.isInteger(n) && n! > 0 ? n! : 0; };
/** The stage of the next task of a kind of the pack: 1 at first; the kind's generator keeps it within its own stages. */
export const stageOf = (s: Pick<Save, 'stages'>, kind: string): number => Math.floor(stepsOf(s, kind) / STAGE_STEPS) + 1;
/**
 * A task of a kind of the pack solved: a clean solve is a step up - two in a row a stage, the top stage the last; one
 * wrong answer, or a helper taken (`helped`; `recordTask` counts a clean solve that took long as one too), ends the run
 * and keeps the stage; two wrong answers or more (the second rung of the hint) take her a stage down, never below the
 * first. `stages`: how many the kind has (0 - not known: no top).
 */
function moveStage(s: Pick<Save, 'stages'>, kind: string, wrong: number, helped: boolean, stages: number) {
  const now = stepsOf(s, kind), stage = Math.floor(now / STAGE_STEPS) * STAGE_STEPS;
  const top = stages > 0 ? (stages - 1) * STAGE_STEPS + STAGE_STEPS - 1 : Infinity;
  const next = wrong === 0 && !helped ? Math.min(top, now + 1) : wrong >= 2 ? Math.max(0, stage - STAGE_STEPS) : stage;
  if (next > 0) (s.stages ??= {})[kind] = next; else if (s.stages) delete s.stages[kind];
}
/** How many tasks in breadth in a row with two wrong answers or more send the skill back to its usual tasks. */
export const WIDE_MISSES = 2;

/**
 * Whether the skill is still in its fast climb: no task of it has taken two wrong answers or more yet. Only `true`
 * ends it - a save without the field, or with a damaged one, climbs.
 */
export const climbs = (k: SkillStat) => k.settled !== true;

/**
 * What the panel tells of a solved task (src/game/taskviews/panel.ts `answerOf`): its type, the ms it was seen, `away` -
 * the page was hidden during it, `hint` - the only help taken was the free hint «Підкажи», no helper of the shop.
 */
export interface TaskNote { type?: string; ms?: number; away?: boolean; hint?: boolean; typed?: boolean; words?: number }
/**
 * Whether a task with help and no mistake keeps the run of clean solves of the achievement going: with the free hint
 * alone - yes (asking the game must not cost more than asking a grown-up, whose long answer keeps it too); with a
 * helper of the shop - no, as before.
 */
const freeHint = (helped: boolean, wrong: number, note?: TaskNote) => helped && wrong === 0 && note?.hint === true;

/** The long answers in a row that step the level down (LEARN-15, the amendment of 2026-12-01). */
export const SLOW_RUN = 3;
/**
 * The clean solves in a row the step back up asks for, to a level long answers took her down from: HOLD_FIRST, twice as
 * many each time she is taken down from that very level again, HOLD_MAX at most.
 */
export const HOLD_FIRST = 4, HOLD_MAX = 16;

/** The level long answers took her down from, when the counters hold a sound one; 0 - none. */
const heldLevel = (skill: SkillId, k: SkillStat) => (Number.isInteger(k.held) && k.held! > LEVELS[skill][0] && k.held! <= LEVELS[skill][1] ? k.held! : 0);
/** The clean solves in a row the step back up to that level asks for (a damaged count asks for the first). */
const heldNeed = (k: SkillStat) => (Number.isInteger(k.need) && k.need! >= HOLD_FIRST ? Math.min(HOLD_MAX, k.need!) : HOLD_FIRST);
/** Whether the parent fixed the level of the skill: the time of an answer then moves nothing of it. */
const isFixed = (s: Save, skill: SkillId) => { const f = s.fixed[skill]; return typeof f === 'number' && f > 0; };

/**
 * Adaptive difficulty (LEARN-15). `wrong` is the number of wrong answers in the task, which is also the step of the hint
 * the child got to (HINTS.md): two clean solves in a row step the level up; a task that reached the third step, or two
 * tasks in a row that reached the second, step it down; a single wrong answer keeps the level (and ends both runs).
 * `streak` counts the clean solves in a row (above 0) or the tasks in a row that ended at the second step (below 0).
 *
 * The fast climb (the amendment of 2026-11-27, decision Q17): while the skill climbs, every clean solve steps the level
 * up, not every second one - a child for whom the tasks are easy gets to her level in a few tasks, not in a whole world.
 * One wrong answer neither ends the climb nor moves the level. A task with two wrong answers or more ends it for good
 * (`settled` in the counters) and is itself counted by the rule above, as is every task after it. The climb goes as
 * far as the ladder to 20 (TOP_20): the numbers to 100 (LEARN-44) are stepped into by the rule of the card, two clean
 * solves a level, however easy the numbers to 20 were.
 *
 * A task in breadth (LEARN-27; `note.type` is one of `WIDE`) is counted - the task, its wrong answers, a clean solve,
 * its answer for the parents' report - and moves nothing: not the level, not the run of clean solves, not the end of the
 * climb. A hard example of another kind says nothing about the level of the usual ones. Only this: `WIDE_MISSES` such
 * tasks in a row with two wrong answers or more end the run of clean solves (`streak` 0), so the usual tasks of the top
 * level come alone until two of them are solved cleanly again (src/game/wide.ts). `wideMiss` counts those tasks in a
 * row; a task in breadth that took fewer wrong answers starts the count again.
 *
 * The time of an answer (the amendment of 2026-12-01, the customer's word: «долгий ответ не повышает уровень, со спуском
 * после трёх долгих подряд»; what is long: src/game/answers.ts `paceOf`). A child who goes to ask gives no wrong answer,
 * so by the mistakes alone her level only grows. A clean solve that took long is paid and praised as any other, is a
 * clean solve for the parents and for the run of the achievement - and raises no level: the run towards the next one
 * starts again. SLOW_RUN of them in a row step the level down, and the way back up to that level asks for HOLD_FIRST
 * clean solves in a row (not two, not the one of the fast climb), twice as many after each new step down from it; back
 * on that level, the first clean solve in time ends this. Three in a row everywhere, back on that level too (the
 * customer's word of 2026-12-01: «три везде»). Only a clean solve in time ends a run of long ones. An answer out of
 * the measure (the page was hidden, the time ran to its ceiling) raises no level either and is no long answer: the doubt
 * is the child's. Not judged by the time, so counted as before: a task in the world, a type long by its nature, a task
 * with a wrong answer or a helper, a task in breadth (but for a kind of the pack of the logic tasks: its own stage does
 * not grow for a long answer, see there), and every task of a skill whose level the parent fixed.
 */
export function recordTask(s: Save, skill: SkillId, wrong: number, helped = false, note?: TaskNote) {
  // read before the answer is written down: her usual time must not have this very answer in it
  const pace = wrong === 0 && !helped ? paceOf(s, skill, note) : null;
  // its answer for the parents' report (src/game/answers.ts): right when at the first try with no helper, as `first`;
  // `note` - the type of its task and its time (TaskResult of the panel; a task in the world names its step)
  if (note?.type) noteAnswer(s, skill, { type: note.type, ok: wrong === 0 && !helped, ms: note.ms, pace });
  // the ring of the last skills (LEARN-16, src/game/planner.ts `weakest`): a replay does not give this one next
  const ring = (s.recentSkills ??= []);
  ring.push(skill);
  if (ring.length > RECENT_SKILLS_KEPT) ring.splice(0, ring.length - RECENT_SKILLS_KEPT);
  const k = (s.skills[skill] ??= statOf(s, skill));
  const [min, max] = LEVELS[skill];
  k.tasks++; k.errors += wrong;
  if (isWide(note?.type)) {
    // with a helper and no mistake: no clean solve, as for a usual task
    const clean = wrong === 0 && !helped;
    countClean(s, clean || freeHint(helped, wrong, note) ? 0 : 1);
    if (clean) k.first++;
    // the tasks in breadth in a row that went badly, this one counted (a damaged count starts from none)
    const missed = (Number.isInteger(k.wideMiss) && k.wideMiss! > 0 ? k.wideMiss! : 0) + 1;
    if (wrong < 2) delete k.wideMiss;
    else if (missed < WIDE_MISSES) k.wideMiss = missed;
    // the run of clean solves ends; a run towards a step down (below 0) is not this task's to touch
    else { delete k.wideMiss; k.streak = Math.min(k.streak, 0); }
    // A kind of the pack has a stage of its own, and that alone moves. The stage is the kind's level, so the time of
    // the answer counts for it as for a level (the customer's «долгий ответ не повышает уровень»; the lead's decision of
    // 2026-12-01): a clean solve that took long, or one out of the measure, raises no stage - it stands, the run
    // towards the next one starts again, as after a helper. No step down for long answers. Not judged by the time, as
    // everywhere: the kinds long by their nature (`UNTIMED`) and a skill whose level the parent fixed.
    if (note?.type && isLogicType(note.type)) {
      const late = !isFixed(s, skill) && (pace === 'slow' || pace === 'away');
      moveStage(s, note.type, wrong, helped || late, packStages(note.type));
    }
    return;
  }
  // Solved with help (the free hint, the owl, the abacus, src/game/helpers.ts) and no mistake: no error, but no clean
  // solve either - the run towards the next level starts again, the level stays. The run of the achievement ends with a
  // helper of the shop and goes on with the free hint alone.
  if (helped && wrong === 0) { countClean(s, freeHint(helped, wrong, note) ? 0 : 1); k.streak = 0; k.level = withinLevels(skill, k.level); return; }
  const paced = isFixed(s, skill) ? null : pace;
  if (paced === 'slow' || paced === 'away') {
    // right at the first try: a clean solve for the parents and the achievement, but no step towards the next level
    countClean(s, 0); k.first++; k.streak = 0;
    if (paced === 'slow') {
      const run = (Number.isInteger(k.slow) && k.slow! > 0 ? k.slow! : 0) + 1;
      if (run < SLOW_RUN) k.slow = run;
      else {
        delete k.slow;
        if (k.level > min) {
          k.need = heldLevel(skill, k) === k.level ? Math.min(HOLD_MAX, heldNeed(k) * 2) : HOLD_FIRST;
          k.held = k.level; k.level--;
        }
      }
    }
    k.level = withinLevels(skill, k.level);
    return;
  }
  if (paced === 'quick') delete k.slow;
  countClean(s, wrong);
  if (wrong >= 2) k.settled = true;
  if (wrong === 0) {
    k.first++; k.streak = Math.max(1, k.streak + 1);
    const held = heldLevel(skill, k);
    // in time, on the level long answers took her down from (or above it): she holds it now
    if (held && k.level >= held && paced === 'quick') { delete k.held; delete k.need; }
    const need = held && k.level + 1 === held ? heldNeed(k) : climbs(k) && k.level < TOP_20 ? 1 : 2;
    if (k.streak >= need && k.level < max) { k.level++; k.streak = 0; }
  } else if (wrong === 1) {
    k.streak = 0;
  } else {
    k.streak = wrong >= 3 ? -2 : Math.min(-1, k.streak - 1);
    if (k.streak <= -2 && k.level > min) { k.level--; k.streak = 0; }
  }
  // A level outside the skill's own (a damaged save) is brought back within them.
  k.level = withinLevels(skill, k.level);
}

/**
 * «А складніше зможеш?» (LEARN-28, decision Q19; src/game/dare.ts): a task of `skill` she took by her own wish on
 * `target`, a level above her own. It is counted as any task - the task, its wrong answers, a clean solve, its answer
 * for the parents' report. Solved cleanly and by herself it takes her to that level at once, the run starting anew.
 * Anything else moves nothing: a harder example she asked for is never a step down, never the end of a run of clean
 * solves, never the end of the fast climb. A clean solve that took long, or out of the measure (`recordTask`), is one of
 * "anything else": it does not take her up, and it is no long answer of the run that steps a level down.
 */
export function recordDare(s: Save, skill: SkillId, target: number, wrong: number, helped = false, note?: TaskNote) {
  const clean = wrong === 0 && !helped;
  const pace = clean ? paceOf(s, skill, note) : null;
  if (note?.type) noteAnswer(s, skill, { type: note.type, ok: clean, ms: note.ms, pace });
  const k = (s.skills[skill] ??= statOf(s, skill));
  k.tasks++; k.errors += wrong;
  countClean(s, clean || freeHint(helped, wrong, note) ? 0 : 1);
  if (!clean) return;
  k.first++;
  const paced = isFixed(s, skill) ? null : pace;
  if (paced === 'slow' || paced === 'away') return;
  const to = withinLevels(skill, target);
  if (to > k.level) {
    k.level = to; k.streak = 0;
    // taken in time to the level long answers took her down from, or above it: she holds it now
    if (paced === 'quick' && to >= heldLevel(skill, k)) { delete k.held; delete k.need; }
  }
}

/**
 * The run of clean solves of every skill (PLAY-08, the achievement `clean_ten`): a task solved at the first try adds
 * one, a task solved after a mistake ends the current run; the best run never goes down. A task closed by the child is
 * not recorded at all (src/game/dialogue.ts calls recordTask for solved ones only), so it leaves the run as it is (R44).
 */
export function countClean(s: Pick<Save, 'clean'>, wrong: number) {
  const c = (s.clean ??= { run: 0, best: 0 });
  c.run = wrong === 0 ? c.run + 1 : 0;
  c.best = Math.max(c.best, c.run);
}
