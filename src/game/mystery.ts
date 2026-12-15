/**
 * The mysterious stars, PLAY-24 (the rule; the stars in the world are ./mystery-stars.ts). A world names the places they may stand
 * (WorldDef.mystery); every day five of them are taken (A5a, the customer's word of 2026-12-15), each with a colour that is
 * the difficulty of its task and the reward written over it: green - a task of her level (10 stars), blue - English from
 * Pip (15), red - a step harder than her level (25). Yellow stars (./star-lane.ts) are no tasks: they lie in lanes, one
 * star each. The task is the planner's (the level of its skill, the examples with mistakes, LEARN-11) with the hint in
 * three rungs; solved, the star is hers with its stars; closed, it stays where it is - no penalty. The next day: other
 * places, other tasks. Once she has met Pip, and while the parent has English on, two of the five are blue (Season 2, step 2,
 * part I; layout §4.5); before the meeting, and with English off, the green ones take their place.
 *
 * Which places and kinds a day has is drawn from the day and the world (the same all day, on every device), never from
 * the game's randomness: the tasks themselves are.
 */
import type { Save, WorldState } from '../core/save';
import { createRng, type Rng } from '../core/rng';
import { pick } from '../core/util';
import { isOpen, type SkillId } from './skills';
import type { TaskResult } from './taskviews/panel';

/** Stars with a task a day in a world. */
export const MYSTERY_COUNT = 5;
/**
 * The stars of the shop a solved one gives, by colour (A5a: the colour is the difficulty). The calls of addStars keep their
 * literal numbers (src/game/no-penalties.test.ts reads them); this table is what they and the tests hold equal.
 */
export const MYSTERY_REWARDS = { green: 10, blue: 15, red: 25 } as const;
/**
 * The star's body, m: the model's height (src/game/boot.ts loads it so), the scale it is drawn at, how high it floats
 * over the ground and how far it bobs up - a world that hides its stars hides this much (src/worlds/fairy/hiding.ts).
 */
export const MYSTERY_STAR = { model: 0.9, scale: 1.5, float: 0.8, bob: 0.18 } as const;
/** The fewest places a world names: fewer, and the places of one day would hardly differ from the day before's. */
export const MYSTERY_MIN_SPOTS = 20;

export type MysteryKind = 'green' | 'blue' | 'red';
/** The kinds of a day without English (Pip not met, or English off): four green, one red, in an order of the day. */
export const MYSTERY_PLAIN_SET: readonly MysteryKind[] = ['green', 'green', 'green', 'green', 'red'];
/** The kinds of a day with English: two green, two blue, one red, in an order of the day. */
export const MYSTERY_ENGLISH_SET: readonly MysteryKind[] = ['green', 'green', 'blue', 'blue', 'red'];
/** The colour of each kind, on the star and its sparks; yellow is left for the stars of the lanes (./star-lane.ts). */
export const MYSTERY_COLOR: Readonly<Record<MysteryKind, string>> = { green: '#4fe07c', blue: '#4fb3ff', red: '#ff4f6d' };
/** A step a star may play: a task type or a skill step (src/game/tasks/index.ts `typeOf` gives the type of its level). */
export type MysteryStep = 'add' | 'sub' | 'pattern' | 'compare' | 'en_tap' | 'en_count';
/**
 * The steps a kind plays. Green and red: the tasks of the panel's own skills, red a step above her level (the rule of
 * «А складніше», LEARN-28); a blue star: a word to find or things to count in English - both train the English words
 * (the phrases have no task of the panel in step 2: once they have, the weaker of the two skills is to be taken).
 */
export const MYSTERY_STEPS: Readonly<Record<MysteryKind, readonly MysteryStep[]>> = {
  green: ['add', 'sub', 'pattern', 'compare'], red: ['add', 'sub', 'pattern', 'compare'], blue: ['en_tap', 'en_count'],
};

/**
 * What a blue star plays once it is opened (Season 2, step 3, docs/18 PLAY-34): the weakest of the open English skills
 * - the lowest share of clean solves, of several such one by `rng` - and a step of it: the English words keep the step
 * the day drew (`en_tap`, `en_count`); the phrases - "give me what I ask" or "answer the guest", Pip asking; reading
 * English - its step by level (src/game/tasks/index.ts BY_LEVEL `en_read`), once that skill is open.
 */
export type BlueStep = 'en_tap' | 'en_count' | 'en_give' | 'en_talk' | 'en_read';
export const BLUE_SKILLS: Readonly<Record<'en_words' | 'en_phrases' | 'en_read', readonly BlueStep[]>> = {
  en_words: ['en_tap', 'en_count'], en_phrases: ['en_give', 'en_talk'], en_read: ['en_read'],
};
export function blueStep(save: Save, drawn: MysteryStep, rng: Rng): BlueStep {
  const share = (k: SkillId) => { const st = save.skills[k]; return st && st.tasks > 0 ? st.first / st.tasks : 0; };
  const open = (Object.keys(BLUE_SKILLS) as (keyof typeof BLUE_SKILLS)[]).filter((k) => isOpen(save, k));
  const low = Math.min(...open.map(share));
  const skill = pick(open.filter((k) => share(k) === low), rng);
  return skill === 'en_words' && (BLUE_SKILLS.en_words as readonly string[]).includes(drawn) ? (drawn as BlueStep) : pick(BLUE_SKILLS[skill], rng);
}

/** A star of the day: the index of its place in the world's list, its kind and the step of its task. */
export interface MysteryStar { id: number; spot: number; kind: MysteryKind; step: MysteryStep }

/** Whether the days have blue (English) stars for this save: Pip is met and the parent has English on (layout §4.4-4.5). */
export const englishStars = (save: Pick<Save, 'pip' | 'english'>): boolean => save.pip.met === true && save.english !== false;

/**
 * What a world names (WorldDef.mystery): the places, and `showR` - m, the stars are drawn only while an unsolved one is
 * this near her (a world close to its budget of draw calls; absent: always, as in the first world).
 */
export interface MysteryDef {
  readonly spots: readonly { readonly x: number; readonly z: number }[]; readonly showR?: number;
  /**
   * THE PLACE where a world plays the task of a star in the world instead of on the panel (A5d: the gates with numbers). Called
   * as the star opens, with the star, the step it plays and the level it is on; a promise of its result - the star then goes on
   * exactly as after a panel task (the same record to the skill, the same reward by its colour, the same «closed: it waits») -,
   * or null: the panel plays it, as before. The world's own tasks must end in a `TaskResult` of the same kind the panel's do.
   */
  readonly play?: (star: Omit<MysteryStar, 'step'> & { step: string }, level: number) => Promise<TaskResult> | null;
}

/** What the save keeps of them in a world (`ws.mystery`): the day the stars are of and the ids solved on it. */
export interface MysteryState { day: string; solved: number[]; told?: boolean }

/**
 * The stars of `day` in world `worldId` of its `spots` places: MYSTERY_COUNT different places (all of them if fewer), the
 * kinds the set of the day in an order of the day. The ids are 0..n-1 - the save keeps the solved ones. `english`
 * (`englishStars` of the save): two of them are blue; the places are the same five either way - the day she meets Pip no
 * star moves, two turn blue.
 */
export function dailyStars(worldId: string, day: string, spots: number, english = false): MysteryStar[] {
  const rng = createRng(`mystery:${worldId}:${day}`);
  const order = Array.from({ length: spots }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const n = Math.min(MYSTERY_COUNT, spots);
  const set = [...(english ? MYSTERY_ENGLISH_SET : MYSTERY_PLAIN_SET)];
  for (let i = set.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [set[i], set[j]] = [set[j], set[i]];
  }
  return order.slice(0, n).map((spot, id) => {
    const kind = set[id % set.length], steps = MYSTERY_STEPS[kind];
    return { id, spot, kind, step: steps[Math.floor(rng() * steps.length)] };
  });
}

/**
 * The state of the stars of `day` in `ws`: a new day (or a damaged state) starts it anew - nothing solved, the line of
 * the day not said yet. The same object is returned while the day lasts.
 */
export function mysteryOf(ws: WorldState, day: string): MysteryState {
  const m = ws.mystery;
  if (m && typeof m === 'object' && m.day === day && Array.isArray(m.solved)) return m;
  return (ws.mystery = { day, solved: [] });
}

/** What is wrong with a world's places: too few, or two of them closer than `gap` m (they would read as one). */
export function mysteryProblems(def: MysteryDef, gap = 6): string[] {
  const out: string[] = [];
  if (def.spots.length < MYSTERY_MIN_SPOTS) out.push(`${def.spots.length} places of the mysterious stars, not at least ${MYSTERY_MIN_SPOTS}`);
  def.spots.forEach((a, i) => def.spots.slice(i + 1).forEach((b, k) => {
    if (Math.hypot(a.x - b.x, a.z - b.z) < gap) out.push(`places ${i} and ${i + 1 + k} of the mysterious stars stand closer than ${gap} m`);
  }));
  return out;
}
