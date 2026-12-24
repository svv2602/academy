/**
 * The planner of the panel tasks: which task the conversations give next.
 * - LEARN-11: an example of addition, take away or the composition of a number that had a mistake is kept in the save
 *   (`save.hard`); it comes back no earlier than after two other tasks, and again, until it is solved cleanly twice
 *   since its last mistake. The number house is not kept: its "example" is a whole house of floors, not one sum.
 * - LEARN-13: the same task (the same numbers, or the same things) is never given twice in a row, of any type.
 * - LEARN-16: replaying a finished chain plays the step whose skill has the lowest share of clean solves.
 * - LEARN-28: a harder example she asked for is always a new one of that level - no kept example comes in its place -
 *   and a mistake in it keeps nothing: it would come back to her uninvited, a level above her own.
 * - The subjects alternate (Season 2, step 2, part I; layout §4, src/s2/subjects.ts): the subject of every task solved
 *   is noted in the ring `save.recent`, and where a place replays its tasks (`replayStep`: a finished chain, Pip's
 *   request once it is done) the subject comes first - not the one of the task before, then the one furthest behind
 *   its share - and the weakest skill within it. The first pass of a chain plays its steps as they stand (R10).
 * Every random choice comes from the rng it is given (ARCH-08): one seed, one sequence of tasks.
 */
import type { Rng } from '../core/rng';
import { pick } from '../core/util';
import { HARD_MAX, type HardExample, type Save } from '../core/save';
import type { SkillId } from './skills';
import { generate, type TaskSpec } from './tasks/index';
import { enTapExample, kindOf } from './tasks/en_tap';
import { noteExample } from './tasks/note';
import { NOTE_IDS, type NoteId } from '../s2/strings-book';
import { noteAnswer } from './answers';
import { isWord, type Subject } from '../s2/types';
import { targetShares } from '../s2/shares';
import { SUBJECT_OF, noteSubject, pickSubject } from '../s2/subjects';
import { meetWord } from '../ui/wordbook';
import { isLogicType, type TaskType } from './tasks/types';
import { example as addExample } from './tasks/add';
import { example as subExample } from './tasks/sub';
import { example as missingExample } from './tasks/missing';
import { generate as riddleGenerate, recentTales } from './tasks/riddle';
import { capsOf } from './tasks/number-cap';
import { withCatCheck } from './cat-check';
import { answerOf, showTask, type TaskHooks, type TaskResult } from './taskviews/panel';

/** How many other tasks come between an example with a mistake and its return (LEARN-11). */
export const GAP = 2;
/** How many clean solves since its last mistake take an example off the list (LEARN-11). */
export const CLEAN = 2;
/** How many times a task is drawn again when it is the one given just before (LEARN-13). */
const REDRAWS = 50;
/**
 * The types whose examples with mistakes are kept: addition, take away, the missing addend (the composition of a number),
 * the English word of "listen and touch" (a hard word comes back, as LEARN-11), and the note read with mistakes.
 */
const KEPT: readonly TaskType[] = ['add', 'sub', 'missing', 'en_tap', 'note'];

/**
 * What makes a task the same task (LEARN-13: the same numbers or the same things), and for the kept types the key of
 * the example in the save. A task of numbers is its numbers, whatever things are drawn and wherever they lie (8 + 5 of
 * flowers is 8 + 5 of stars); a task of things is its things; the order on screen counts only where it is the task
 * (a row, a sequence to repeat, the cards laid out).
 */
export function sameness(s: TaskSpec): string {
  switch (s.type) {
    case 'add': return `add:${s.body.a}+${s.body.b}`;
    case 'sub': return `sub:${s.body.total}-${s.body.gone}`;
    case 'missing': return `missing:${s.body.a}+?=${s.body.sum}`;
    case 'count': return `count:${s.body.n}`;
    case 'compare': return `compare:${s.body.groups.join(',')}:${s.body.more ? 'more' : 'fewer'}`;
    case 'signs': return `signs:${s.body.a},${s.body.b}`;
    case 'neighbors': return `neighbors:${s.body.n}:${s.body.before ? 'before' : 'after'}`;
    case 'order': return `order:${[...s.body.sorted].join(',')}`;
    case 'house': return `house:${s.body.roof}:${s.body.floors.map((f) => f.join('+')).join(',')}:${s.body.gap.floor}${s.body.gap.side}`;
    case 'odd': return `odd:${[...s.body.things].sort().join(',')}:${s.body.things[s.body.answer]}`;
    case 'pairs': return `pairs:${s.body.deck.join(',')}`;
    case 'sort': return `sort:${s.body.colors.join(',')}:${s.body.queue.join(',')}`;
    case 'pattern': return `pattern:${s.body.unit}:${s.body.row.join(',')}`;
    case 'simon': return `simon:${s.body.pads.join(',')}:${s.body.seq.join(',')}`;
    case 'diff': return `diff:${s.body.things.map((t) => `${t.prop}${t.color}${t.n}`).join(',')}:${s.body.changes.map((c) => c.at).join(',')}`;
    case 'puzzle': return `puzzle:${s.body.cols}x${s.body.rows}:${s.body.picture}`;
    case 'en_tap': return `en_tap:${s.body.word}`;
    case 'en_count': return `en_count:${s.body.n}`;
    case 'note': return `note:${s.body.id}`;
    case 'sum3': return `sum3:${s.body.parts.join('+')}`;
    case 'gap': return `gap:${s.body.total}-?=${s.body.left}`;
    case 'chain': return `chain:${s.body.first}${s.body.addsFirst ? '+' : '-'}${s.body.second}${s.body.addsFirst ? '-' : '+'}${s.body.third}`;
    case 'exprs': return `exprs:${s.body.sides.map((x) => `${x.a}${x.sign}${x.b}`).join(',')}`;
    case 'story': return `story:${s.body.first}${s.body.addsFirst ? '+' : '-'}${s.body.second}${s.body.addsFirst ? '-' : '+'}${s.body.third}`;
    // Season 2, step 3: what is asked is the task, wherever its things lie
    case 'en_give': return `en_give:${s.body.parts.map((p) => `${p.n}${p.colour ?? ''}`).join('+')}${s.body.word}`;
    case 'tell': return `tell:${s.body.id}`;
    case 'en_letter': return `en_letter:${s.body.word}`;
    case 'en_word': return `en_word:${s.body.mode}:${s.body.word}`;
    case 'en_talk': return `en_talk:${s.body.pair}`;
    // a type that is none of the above - a task of the pack of the logic tasks (LEARN-33): it is all it shows
    default: { const x = s as { type: string; body: unknown }; return `${x.type}:${JSON.stringify(x.body)}`; }
  }
}

const typeOfKey = (k: string) => k.slice(0, k.indexOf(':')) as TaskType;
const inRange = (...xs: number[]) => xs.every((x) => Number.isInteger(x) && x >= 1 && x <= 20);

/** The task of a kept example, built anew on its level (the things and choices from `rng`); null for a damaged one. */
function rebuild(h: HardExample, rng: Rng): TaskSpec | null {
  const level = Math.min(5, Math.max(1, h.l));
  let m = /^add:(\d+)\+(\d+)$/.exec(h.k);
  if (m) { const [a, b] = [+m[1], +m[2]]; return inRange(a, b, a + b) ? addExample(level, a, b, rng) : null; }
  m = /^sub:(\d+)-(\d+)$/.exec(h.k);
  if (m) { const [total, gone] = [+m[1], +m[2]]; return inRange(total, gone) && gone < total ? subExample(level, total, gone, rng) : null; }
  m = /^missing:(\d+)\+\?=(\d+)$/.exec(h.k);
  if (m) { const [a, sum] = [+m[1], +m[2]]; return inRange(a, sum) && a < sum ? missingExample(level, a, sum, rng) : null; }
  m = /^en_tap:([a-z_]+)$/.exec(h.k);
  if (m) { const w = m[1]; return isWord(w) && kindOf(w) ? enTapExample(level, w, rng) : null; }
  m = /^note:(note_\d+)$/.exec(h.k);
  if (m) { const id = m[1] as NoteId; return NOTE_IDS.includes(id) ? noteExample(level, id, rng) : null; }
  return null;
}

/** An example as the parents read it, in numbers: "8 + 5", "13 − 6", "3 + ? = 7". */
export function exampleText(k: string): string {
  const [, body = k] = /^\w+:(.*)$/.exec(k) ?? [];
  return body.replace(/([+\-=])/g, ' $1 ').replace(/-/g, '−').replace(/\s+/g, ' ').trim();
}

/** The `n` hardest examples kept (PLAY-15): the most wrong answers first, of two alike the one met last. */
export function hardest(save: Save, n = 5): string[] {
  return [...save.hard.list].sort((x, y) => y.e - x.e || y.at - x.at).slice(0, n).map((h) => exampleText(h.k));
}

/** How many of a skill's last answers tell whether it is weak (LEARN-16): its share of answers right at the first try. */
export const WEAK_ANSWERS = 10;
/** With fewer answers than this a skill is not known yet: it takes its turn with the others, it is not the weakest. */
export const WEAK_KNOWN = 3;
/** A skill whose share of answers right at the first try, of its last WEAK_ANSWERS, is below this is weak. */
export const WEAK_SHARE = 0.8;

/** The share of answers right at the first try among the last WEAK_ANSWERS of `skill` (save.answers), or null with fewer than WEAK_KNOWN. */
export function recentShare(save: Save, skill: SkillId): number | null {
  const list = (save.answers?.[skill] ?? []).slice(-WEAK_ANSWERS);
  return list.length < WEAK_KNOWN ? null : list.filter((a) => a.ok === 1).length / list.length;
}

/** How many tasks ago `skill` was last recorded (save.recentSkills); a skill not in the ring - longest ago of all. */
const ago = (save: Save, skill: SkillId) => {
  const ring = save.recentSkills ?? [], i = ring.lastIndexOf(skill);
  return i < 0 ? Infinity : ring.length - 1 - i;
};

/**
 * The step to replay of a finished chain, or of a place that replays its steps (LEARN-16, LEARN-42; `place` - see Save.replayed).
 * Until 2026-12-06 the skill of the lowest share of clean solves over the whole game, and it stayed that one: one slip
 * in a skill played a dozen times, against a few clean tasks of the others, made it the weakest at every replay of the
 * characters that have it, for good - its share only nears 100 %. Now:
 *   1. not the skill of the task just before in the game (the last of save.recentSkills), nor the one this place replayed
 *      last - while another step is left; the place's own last is given up first: no skill twice in a row comes first;
 *   2. of those, a weak skill (`recentShare` below WEAK_SHARE - by its last answers, not the whole game): the weakest;
 *   3. none weak, or none known yet: they take turns - the one played longest ago;
 * of steps alike, the one played longest ago, then one draw of `rng` (always one, as the random pick of before).
 */
export function weakest<S>(steps: readonly S[], skillOf: (s: S) => SkillId, save: Save, rng: Rng, place?: string): S {
  const last = save.recentSkills?.at(-1), here = place === undefined ? undefined : save.replayed?.[place];
  const without = (...skills: (string | undefined)[]) => steps.filter((s) => !skills.includes(skillOf(s)));
  const candidates = [without(last, here), without(last), without(here), steps].find((c) => c.length > 0) ?? steps;
  const share = (s: S) => recentShare(save, skillOf(s));
  const weak = candidates.filter((s) => { const v = share(s); return v !== null && v < WEAK_SHARE; });
  const low = Math.min(...weak.map((s) => share(s)!));
  const pool = weak.length ? weak.filter((s) => share(s) === low) : candidates;
  const far = Math.max(...pool.map((s) => ago(save, skillOf(s))));
  return pick(pool.filter((s) => ago(save, skillOf(s)) === far), rng);
}

/**
 * The step a place replays where the subjects alternate (layout §4): first the subject - of those the steps have, by
 * the rule of src/s2/subjects.ts `pickSubject` over the ring `save.recent` and the shares the parent set - then, of the
 * steps of that subject, the one `weakest` picks (one draw of `rng`, as a replay always took). `place` - the character
 * (`<world>:<id>`) or `pip`: its pick is kept (save.replayed), and its next replay is of another skill when it has one.
 */
export function replayStep<S>(steps: readonly S[], of: { skill: (s: S) => SkillId; subject: (s: S) => Subject }, save: Save, rng: Rng, place?: string): S {
  const subject = pickSubject(save.recent, targetShares(save), steps.map(of.subject));
  const step = weakest(steps.filter((s) => of.subject(s) === subject), of.skill, save, rng, place);
  if (place !== undefined) (save.replayed ??= {})[place] = of.skill(step);
  return step;
}

export interface Planner {
  /**
   * The next task of `type` on `level`: an example with a mistake that is due, or a new one unlike the one before.
   * `asked` - a task she asked for above her level (LEARN-28): a new one of that level, whatever example is due. The
   * due one keeps waiting for the next task of her own.
   */
  next(type: TaskType, level: number, rng: Rng, asked?: boolean): TaskSpec;
  /**
   * Notes how a task given by `next` ended: a mistake keeps its example, a clean solve counts towards taking it off.
   * A mistake in a task she asked for (`asked`) starts no keeping: the example would come back by itself, a level above
   * her own, and be counted as her usual task. An example kept already is noted as ever, on the level it was kept with.
   * A task solved - with mistakes or without, asked for or not - is noted in the ring of the last subjects
   * (`save.recent`); a task closed is not: it was not played.
   */
  done(spec: TaskSpec, res: TaskResult, asked?: boolean): void;
  /** `runTask` of the panel through the planner: the task is planned, shown, and its end noted. */
  runTask(type: TaskType, level: number, hooks: TaskHooks, rng: Rng, asked?: boolean): Promise<TaskResult>;
  /**
   * A task made by its caller (a resident's own story, ./own-tale.ts), shown and its end noted as `runTask` notes one:
   * no kept example takes its place.
   */
  runSpec(spec: TaskSpec, hooks: TaskHooks, asked?: boolean): Promise<TaskResult>;
}

/** The skill a task of two skills is noted for besides its own (its level never moved by it), or null. */
export function alsoOf(spec: TaskSpec): SkillId | null {
  switch (spec.type) {
    case 'note': return spec.body.also ?? null;
    case 'en_give': case 'tell': return spec.body.also;
    default: return null;
  }
}

export function createPlanner(save: Save): Planner {
  let last: string | null = null;                      // the task given just before (LEARN-13), for this session
  const given = new WeakMap<TaskSpec, number>();      // the number of the task each spec was given as

  /**
   * The kept example of `type` that waited longest, once two other tasks have come since it was given. Only of the
   * very type: the composition of a number plays the number house on level 4 (R34), and a kept missing addend must not
   * take its place there.
   */
  const due = (type: TaskType, n: number) => save.hard.list
    .filter((h) => typeOfKey(h.k) === type && n - h.at > GAP && h.k !== last)
    .sort((x, y) => x.at - y.at)[0];
  /** A kept example given too early: it waits for its turn. */
  const early = (k: string, n: number) => save.hard.list.some((h) => h.k === k && n - h.at <= GAP);

  function next(type: TaskType, level: number, rng: Rng, asked = false): TaskSpec {
    const n = save.hard.n++;
    let spec: TaskSpec | null = null;
    for (let h = asked ? undefined : due(type, n); h && !spec; h = due(type, n)) {
      spec = rebuild(h, rng);
      if (!spec) save.hard.list.splice(save.hard.list.indexOf(h), 1);     // a damaged example is forgotten
    }
    if (!spec) {
      // a funny word problem keeps its numbers to her addition and subtraction (./tasks/number-cap.ts)
      const make = (): TaskSpec => (type === 'riddle' ? riddleGenerate(level, rng, capsOf(save), recentTales(save.riddleLog)) : generate(type, level, rng));
      spec = make();
      for (let i = 0; i < REDRAWS && (sameness(spec) === last || early(sameness(spec), n)); i++) spec = make();
    }
    const k = (last = sameness(spec));
    const kept = save.hard.list.find((h) => h.k === k);
    if (kept) kept.at = n;
    else if (!asked) spec = withCatCheck(save, spec, rng);   // one of five of addition and take away: the cat's answer to check
    given.set(spec, n);
    return spec;
  }

  function done(spec: TaskSpec, res: TaskResult, asked = false) {
    // the shares of the subjects count every task played; a task of the pack of the logic tasks (LEARN-33) is logic
    if (res.solved) noteSubject(save, isLogicType(spec.type) ? 'logic' : SUBJECT_OF[spec.type]);
    // a word found in "listen and touch" lies in the book from now on, its button marked (part H); quiet: the cat praises
    // the answer at that moment, the book's "A new word!" would talk over it
    if (spec.type === 'en_tap' && res.solved) meetWord(save, spec.body.word, true);
    // a task of two skills is noted for the second as well, the parents see it there; only the first moves its level (the
    // caller records the task's skill): the nuts of note №8 read and added (layout §4.2), and of step 3 - the things given
    // in English counted, the sign read to Pip a word of English
    const also = alsoOf(spec);
    if (also && res.solved) {
      const { ms } = answerOf(res);
      noteAnswer(save, also, { type: spec.type, ok: res.wrong === 0 && res.helped !== true, ms });
    }
    if (!KEPT.includes(spec.type)) return;
    const list = save.hard.list, k = sameness(spec), at = given.get(spec) ?? save.hard.n - 1;
    const h = list.find((x) => x.k === k);
    if (res.wrong > 0) {
      if (h) Object.assign(h, { l: asked ? h.l : spec.level, e: h.e + res.wrong, c: 0, at });
      else if (asked) return;
      else list.push({ k, l: spec.level, e: res.wrong, c: 0, at });
      // Over the limit: the example with the fewest mistakes goes, of two alike the older one, never the one just noted.
      while (list.length > HARD_MAX) {
        const out = list.filter((x) => x.k !== k).sort((x, y) => x.e - y.e || x.at - y.at)[0];
        list.splice(list.indexOf(out), 1);
      }
    } else if (res.solved && h && ++h.c >= CLEAN) list.splice(list.indexOf(h), 1);
  }

  return {
    next, done,
    async runTask(type, level, hooks, rng, asked = false) {
      const spec = next(type, level, rng, asked);
      const res = await showTask(spec, hooks);
      done(spec, res, asked);
      return res;
    },
    async runSpec(spec, hooks, asked = false) {
      given.set(spec, save.hard.n++);
      last = sameness(spec);
      const res = await showTask(spec, hooks);
      done(spec, res, asked);
      return res;
    },
  };
}
