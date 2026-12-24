/**
 * A task as data (ARCH-09): a generator turns a level and the task's `rng` into a description of the task - what is
 * asked, what is shown, the right answer and the steps of its hint. Showing it (on the panel, later in the world) is
 * another module that takes this description and draws no random numbers of its own.
 *
 * The generators are pure: no page, no styles, no `Math` randomness - every choice comes from the `rng` they are given,
 * in the same order as the panel code drew it before the split, so one seed still builds the same task (R20).
 */
import { randInt, shuffle } from '../../core/util';
import type { Rng } from '../../core/rng';
import type { Key, SpokenKey } from '../../ui/strings';

export type TaskType = 'count' | 'add' | 'sub' | 'compare' | 'pattern' | 'odd' | 'pairs' | 'order' | 'sort' | 'simon' | 'missing' | 'house'
  | 'neighbors' | 'signs' | 'diff' | 'puzzle' | 'en_tap' | 'en_count' | 'note'
  // the kinds of Season 2, step 3, part A (docs/18-season-2-step3.md): English and reading
  | 'en_give' | 'tell' | 'en_letter' | 'en_word' | 'en_talk'
  // the tasks in breadth (LEARN-27, src/game/wide.ts): given on the top level of addition and take away
  | 'sum3' | 'gap' | 'chain' | 'exprs' | 'story'
  // Season 3: the funny word problems (LEARN-41, ./riddle.ts), the skill "Задачі"
  | 'riddle'
  // the school of the sea (the customer's «школу пробуем на море» of 2026-12-11, ./measure.ts): metres, litres, kilograms
  | 'measure'
  // the time, the skill «Час» of the reserve (docs/worlds/world-6.md, ./clock.ts): the parts of the day, a clock face
  | 'time';
/**
 * The logic tasks of the pack (LEARN-33, src/logic/): harder rows of numbers and of figures, counting figures, a table
 * of two rules, a square of pictures, sticks. Given in breadth on the top level of the logic skills (src/game/wide.ts).
 * Their code is no part of the installation: the game brings it apart (src/game/pack.ts), and until it is there none
 * of them is given. Here only their names are known. A task of the pack goes the way of every task - through the
 * planner to the panel - under its name, as a `TaskType` (`packType`): the tables of the installation, which list the
 * types above one by one, never meet it.
 */
export const LOGIC_TYPES = ['seq', 'rowfix', 'figcount', 'matrix', 'latin', 'sticks'] as const;
export type LogicType = typeof LOGIC_TYPES[number];
export const isLogicType = (type: string): type is LogicType => (LOGIC_TYPES as readonly string[]).includes(type);
/** A type of the pack as the type of a task to give. */
export const packType = (type: LogicType) => type as string as TaskType;

/**
 * One step of a hint, carried out by the view in the order of the list once the cat has said the line of its rung.
 * `countOn`: "10" over the full frame, then 11, 12, ... (ten frames); `fillTen`: the second group fills the first frame
 * up to ten, then the rest is counted on; `takeToTen`: the things over ten go, then the rest of the gone ones, then the
 * things left are counted; `track`: the cat walks a number track from 1; `tryBaskets`: the gem tries each basket in turn;
 * `countUp` (the composition of a number): from the known number, dots come one by one with the numbers up to the sum,
 * then the dots are counted 1, 2, 3 - how many were missing; `countCells` (the neighbours of a number): the cat counts the
 * cells of the track one by one and stops at the empty one, saying its number; `pairUp` (the signs): both numbers are laid
 * out as things in ten frames, matched in pairs one to one, the things left over of the larger number glow;
 * `countGone` (the missing number of a take away): the things taken away are counted aloud one by one;
 * `showMid` (a chain of two actions): the number after the first action is shown, then the second action is played
 * thing by thing, the number going on with it; `showExample` (a story in pictures): the story is written out as an
 * example in numbers.
 */
export type HintStep =
  | { do: 'countAloud'; which: 'all' | 'left' } | { do: 'countOn'; which: 'all' | 'left' } | { do: 'fillTen' } | { do: 'takeToTen' }
  | { do: 'showNumbers' } | { do: 'grow' | 'shrink' } | { do: 'markUnits' } | { do: 'frameAlike' } | { do: 'track' }
  | { do: 'tryBaskets' } | { do: 'pulseNext' } | { do: 'replay' } | { do: 'pulseAnswer' } | { do: 'countUp' }
  | { do: 'countCells' } | { do: 'pairUp' } | { do: 'outline' } | { do: 'readAlong' } | { do: 'slowly' }
  | { do: 'countGone' } | { do: 'showMid' } | { do: 'showExample' }
  // the logic tasks of the pack: what each does is told in src/logic/types.ts
  | { do: 'arcs' } | { do: 'countFigures' } | { do: 'frameLines' } | { do: 'dimUsed' } | { do: 'keepSquares' } | { do: 'showSwap' }
  // Season 2, step 3: `askCard` (give the things asked) - the card of the ask over the basket: dots by the number, a spot of
  // the colour, the thing; `showWord` (the first letter) - the word written under the picture, its first letter outlined;
  // `spellOut` (a word to read) - the letters light one by one, nothing said; `sayWord` - the voice of the book says the
  // word; `firstLetters` - the first letter of the word and of every written choice outlined; `markAbout` (answer the
  // guest) - what the question is about outlined (no picture: its translation written), a yes / no answer gets 👍 / 👎,
  // a number its dots; `numberSteps` (the recipe of the day) - the number of each step stands by its sentence
  | { do: 'askCard' } | { do: 'showWord' } | { do: 'spellOut' } | { do: 'sayWord' } | { do: 'firstLetters' } | { do: 'markAbout' }
  | { do: 'numberSteps' }
  // Season 3, the funny word problems (LEARN-41): `underlineQuestion` - the question of the story underlined (nothing of
  // the answer); `showParts` - the numbers of the story as groups of their pictures, the number too many crossed out (in
  // a catch, the sentences between the first and the question), the example of the story without its answer
  | { do: 'underlineQuestion' } | { do: 'showParts' }
  // Numbers to 100 (LEARN-44, ./tens.ts), drawn as strips of ten and dots of one: `countTens` - the strips counted by
  // tens (10, 20, ...), then the dots on by ones (`which: 'left'` - those not gone); `fillTens` (adding across a ten) - the
  // dots of the second number fill the first one's ten up to a round number, the rest counted on; `takeTens` (taking away
  // across a ten) - the ones go down to the round number, a strip breaks into dots and the rest of the gone ones go, what
  // is left counted; `compareTens` (the signs) - both numbers as strips and dots, the tens matched, then the ones when the
  // tens are alike; `countUpTens` (the missing addend) - from the known number on by tens, then by ones, up to the sum
  | { do: 'countTens'; which: 'all' | 'left' } | { do: 'fillTens' } | { do: 'takeTens' } | { do: 'compareTens' } | { do: 'countUpTens' }
  // the time (./time.ts): `hands` - the short hand and the number of its hour lit (and the long one's 12 or 6); `tick` -
  // the short hand steps on hour by hour, each hour counted; `fives` - the minutes written by fives round the face
  | { do: 'hands' } | { do: 'tick' } | { do: 'fives' };
/**
 * One rung of the hint: the line the cat says, and what is shown on screen once it has ended. `outline` (the English
 * words, Season 2): the right picture is outlined. `readAlong` (a note, Season 2): the words of the text light up one
 * by one; `slowly`: "read slowly" in the bubble, never said, and the key words of the text lit. A rung of no line (null: the English tasks, whose cat's lines are not
 * recorded yet - R25) carries out its steps right after the shake.
 */
export interface HintRung { key: SpokenKey | null; steps: readonly HintStep[] }
/**
 * The hint in three rungs (LEARN-10, HINTS.md): the first mistake says the way and shows nothing, the second solves it
 * together step by step, the third and every later one lights the right answer. What the second showed stays on screen.
 */
export interface Hint { rungs: readonly [HintRung, HintRung, HintRung] }
/** The hint of a type: its way (said only), its solution shown together, and the lit answer with the one line of rung 3. */
export const ladder = (way: SpokenKey, together: HintRung, lit: readonly HintStep[] = [{ do: 'pulseAnswer' }]): Hint =>
  ({ rungs: [{ key: way, steps: [] }, together, { key: 'h3_show', steps: lit }] });
/** The rung of mistake `round`: 1, 2, then 3 for the third and every later one. */
export const rungOf = (hint: Hint, round: number): HintRung => hint.rungs[Math.min(Math.max(round, 1), 3) - 1];
/**
 * The condition of the very example, with its numbers (`cond_add`: «Скільки буде {a} + {b}?»): a key of the table and
 * its values. Read on the panel, never said (the customer's «делаем, старые удаляем» of 2026-12-11).
 */
export interface Cond { key: Key; vars?: Readonly<Record<string, string | number>> }
/**
 * `prompt`: the general question of the type (`t_*`), the condition read when the task has no `cond` of its own;
 * `cond`: the condition of this very example ("Скільки буде 8 + 5?"), when the type has one. Neither is said: who
 * gives the task says a general line (src/game/speech.ts `task`).
 */
export interface Spec<T extends TaskType, B> {
  type: T; level: number; prompt: Key; cond?: Cond; hint: Hint | null; body: B;
  /**
   * The way (the line of rung 1) is said right after the question, before any mistake: a stage where she meets
   * something for the first time (LEARN-33: her first equalities of sticks). The mistakes then go on from rung 2.
   * Unlike a helper taken (the owl) it is the task's own doing: a solve with no mistake is a clean one all the same.
   */
  wayFirst?: true;
  /** The example comes with the cat's own answer, to be checked (src/game/cat-check.ts): addition and take away only. */
  check?: CatCheck;
}
/**
 * The cat's answer to an example (src/game/cat-check.ts): `claim` - his number, `right` - whether it is; `ask` - the line he asks
 * with; `options` - the numbers to choose the right one from once his is off.
 */
export interface CatCheck { claim: number; right: boolean; ask: SpokenKey; options: number[] }
/**
 * A question shown in the bubble and never said by the cat (the English tasks of Season 2): `key` - its text (a line of
 * no voice: no clip of it is recorded, the synthesizer never gets it), `en` - the English clips that ask it, said one
 * after the other by the voice of English (src/s2/types.ts `enVoice`).
 */
export interface ScreenAsk { key: Key; en: readonly string[] }
/** A task asked in English: no spoken question of the cat (`prompt: null`), its question on the screen (`screen`). */
export type EnSpec<T extends TaskType, B> = Omit<Spec<T, B>, 'prompt' | 'cond' | 'check'> & { prompt: null; cond?: undefined; check?: undefined; screen: ScreenAsk };
/**
 * How the task takes one input: the answer is right, wrong, a right step of a longer answer, a miss that is no
 * mistake (memory pairs), or nothing at all (the input does not count now).
 */
export type Outcome = 'right' | 'wrong' | 'step' | 'miss' | 'ignored';
export interface TaskModel<S, St, In> {
  generate(level: number, rng: Rng): S;
  start(s: S): St;
  answer(s: S, st: St, input: In): Outcome;
  /** The inputs that solve the task from state `st`, in order. */
  solution(s: S, st: St): In[];
  result?(s: S, st: St, wrongs: number): number;
}

// ---------- shared by the generators ----------

export const THINGS = ['🌸', '🦋', '🍓', '⭐', '🍄', '🐞', '🍎', '🌼', '🐟', '🍒'];
/** The tilt of each of `n` drawn things, -12..12 degrees: one draw per thing, in the order of the things. */
export const tilts = (n: number, rng: Rng) => Array.from({ length: n }, () => randInt(-12, 12, rng));
/** Up to `n` answer numbers around `correct` within 0..max, sorted; `correct` is always among them. */
export function numberChoices(rng: Rng, correct: number, max: number, n = 4) {
  const set = new Set([correct]);
  for (const d of shuffle([-1, 1, -2, 2, 3, -3], rng)) { const v = correct + d; if (v >= 0 && v <= max && set.size < n) set.add(v); }
  return [...set].sort((a, b) => a - b);
}
