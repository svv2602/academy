/**
 * Achievements (PLAY-08): the twelve of the customer's decision of 2026-11-15 (R42) and the collector of PLAY-25 (2026-11-20), the explorer of PLAY-36 (2026-11-28), the Tree in bloom of WORLD-06 (2026-12-05) and the feast of the lanterns (2026-12-13), for exploring, for trying and for
 * keeping at it. Each condition is a pure function of the save and of what the open worlds are made of (`AchContext`);
 * none reads the time of an answer, a frame count or the length of a session (R04). A received achievement is written
 * into `save.achievements` for ever (R51): nothing here removes one, and a mistake moves no counter but the current run
 * of clean solves (src/game/skills.ts, countClean).
 *
 * This file only knows the conditions and the counters; when the game checks them and shows the scene is PLAY-08's
 * other part. The texts: `ach_<id>_t` (title) and `ach_<id>_d` (description) of src/ui/strings.ts.
 */
import type { Save, WorldState } from '../core/save';
import { dayKey } from './playtime';
import type { SkillId } from './skills';
// the worlds of the shelf (a name with no clock in it: the test of R04 reads the conditions' text)
import { knownWorlds as shelfWorlds } from './artifacts';
import { exploreOf, fullyExplored } from './explore';
import { bloomed } from './bloom';

export type AchievementId =
  | 'first_shard' | 'secret_chest' | 'all_world_stars' | 'first_artifact' | 'three_secrets'
  | 'first_task' | 'try_again' | 'all_skills' | 'fifty_tasks'
  | 'clean_ten' | 'days_3' | 'days_5' | 'collector' | 'explorer' | 'tree_bloom' | 'lanterns';

/** What a world is made of, as the conditions need it; the world gives it (no world's names in this file). */
export interface WorldFacts {
  /** The world id, the key of its progress in `save.worlds`. */
  id: string;
  /** Its characters' chains: a chain is done (its part of the artifact given) when all its steps are. */
  quests: readonly { id: string; steps: readonly unknown[] }[];
  /** The ids of the stars that lie on its ground (not those of a search or a chest). */
  groundStars: readonly number[];
  /** The flag of its chest, if it has one. */
  chest?: string;
  /** The flags of its secrets (the chest is one of them). */
  secrets: readonly string[];
  /** The numbers of the finds of its collections (PLAY-25, ws.found); absent or empty - it has none. */
  collect?: readonly number[];
}

export interface AchContext {
  /** The worlds that can be played. */
  worlds: readonly WorldFacts[];
  /** The skills the tasks of those worlds train: `all_skills` asks for one task of each. */
  skills: readonly SkillId[];
}

export interface Achievement {
  id: AchievementId;
  group: 'explore' | 'effort' | 'series';
  icon: string;
  test(save: Save, ctx: AchContext): boolean;
}

/** The stored progress of a world, read without creating it (asking must change nothing). */
function stored(s: Save, id: string): Partial<WorldState> {
  const w = s.worlds[id];
  return typeof w === 'object' && w !== null ? w : {};
}
const anyWorld = (ctx: AchContext, s: Save, ok: (w: Partial<WorldState>, f: WorldFacts) => boolean) =>
  ctx.worlds.some((f) => ok(stored(s, f.id), f));
const flag = (w: Partial<WorldState>, name: string) => w.flags?.[name] === true;

/** Tasks solved, of every skill, and those solved after a mistake. */
const solved = (s: Save) => Object.values(s.skills).reduce((n, k) => n + (k.tasks || 0), 0);
const afterMistake = (s: Save) => Object.values(s.skills).reduce((n, k) => n + Math.max(0, (k.tasks || 0) - (k.first || 0)), 0);

/** The world flag of a feast of the lanterns whole: the world that keeps the feast raises it. */
export const LANTERNS_ALL = 'lanterns_all';

/** The twelve in the order of the texts (e4-texts.md §1): exploring, trying, keeping at it; then the collector. */
export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: 'first_shard', group: 'explore', icon: '💎',
    test: (s, ctx) => anyWorld(ctx, s, (w, f) => f.quests.some((q) => (w.quests?.[q.id] ?? 0) >= q.steps.length)) },
  { id: 'secret_chest', group: 'explore', icon: '🎁',
    test: (s, ctx) => anyWorld(ctx, s, (w, f) => f.chest !== undefined && flag(w, f.chest)) },
  { id: 'all_world_stars', group: 'explore', icon: '⭐',
    test: (s, ctx) => anyWorld(ctx, s, (w, f) => f.groundStars.length > 0 && f.groundStars.every((id) => w.starsTaken?.includes(id))) },
  { id: 'first_artifact', group: 'explore', icon: '🔮',
    test: (s, ctx) => anyWorld(ctx, s, (w) => w.final === true) },
  { id: 'three_secrets', group: 'explore', icon: '🗝️',
    test: (s, ctx) => ctx.worlds.reduce((n, f) => n + f.secrets.filter((k) => flag(stored(s, f.id), k)).length, 0) >= 3 },
  { id: 'first_task', group: 'effort', icon: '👣', test: (s) => solved(s) >= 1 },
  { id: 'try_again', group: 'effort', icon: '💪', test: (s) => afterMistake(s) >= 1 },
  { id: 'all_skills', group: 'effort', icon: '🎨',
    test: (s, ctx) => ctx.skills.length > 0 && ctx.skills.every((k) => (s.skills[k]?.tasks ?? 0) >= 1) },
  { id: 'fifty_tasks', group: 'effort', icon: '📚', test: (s) => solved(s) >= 50 },
  { id: 'clean_ten', group: 'series', icon: '🎯', test: (s) => (s.clean?.best ?? 0) >= 10 },
  { id: 'days_3', group: 'series', icon: '🌤️', test: (s) => (s.days?.n ?? 0) >= 3 },
  { id: 'days_5', group: 'series', icon: '🌈', test: (s) => (s.days?.n ?? 0) >= 5 },
  // PLAY-25 (the decision of 2026-11-20): every collection of one world whole
  { id: 'collector', group: 'explore', icon: '🧺',
    test: (s, ctx) => anyWorld(ctx, s, (w, f) => (f.collect?.length ?? 0) > 0 && f.collect!.every((i) => w.found?.includes(i))) },
  // PLAY-36 (the explorer's key, the lead's word of 2026-11-28): every point of one world of the shelf (./explore.ts)
  { id: 'explorer', group: 'explore', icon: '🧭',
    test: (s) => shelfWorlds().some((w) => w.shelf !== undefined && fullyExplored(exploreOf(s, w))) },
  // WORLD-06 (the final chapter at the Tree, the customer's word of 2026-12-05): the Tree in bloom - all five artifacts
  // back and the chapter played to its end (./bloom.ts)
  { id: 'tree_bloom', group: 'explore', icon: '🌸', test: (s) => bloomed(s) },
  // the feast of the lanterns whole (src/game/lanterns.ts; the customer's word of 2026-12-13): the world's flag
  { id: 'lanterns', group: 'explore', icon: '🏮', test: (s, ctx) => anyWorld(ctx, s, (w) => flag(w, LANTERNS_ALL)) },
];

/** The achievements whose condition is met and that the save does not hold yet, in the order of ACHIEVEMENTS. */
export function earned(save: Save, ctx: AchContext): AchievementId[] {
  return ACHIEVEMENTS.filter((a) => !(a.id in save.achievements) && a.test(save, ctx)).map((a) => a.id);
}

/** Writes a received achievement with the time it came; one already received keeps its time. Never removes one. */
export function grant(save: Save, id: AchievementId, now = Date.now()) {
  if (!(id in save.achievements)) save.achievements[id] = now;
}

/** Grants every achievement earned now and returns them (none twice). */
export function check(save: Save, ctx: AchContext, now = Date.now()): AchievementId[] {
  const ids = earned(save, ctx);
  for (const id of ids) grant(save, id, now);
  return ids;
}

/**
 * The achievements received whose scene has not been shown yet, in the order they were received, and in the order of
 * ACHIEVEMENTS among those received at once (within a second and a half, they wait in a queue): the first task's scene is not behind the first shard's
 * when the shard came later (a chain of one step, A3c).
 */
export function unshown(save: Save): AchievementId[] {
  const at = (id: AchievementId) => { const t = save.achievements[id]; return typeof t === 'number' ? t : 0; };
  const list = ACHIEVEMENTS.filter((a) => a.id in save.achievements && !(save.achShown ?? []).includes(a.id)).map((a) => a.id)
    .map((id, i) => ({ id, i, t: at(id) })).sort((a, b) => a.t - b.t || a.i - b.i);
  // the ones received at one moment (a gap under a second and a half) keep the order they came in; the groups stand in the order of the list
  const groups: typeof list[] = [];
  for (const x of list) { const last = groups[groups.length - 1]; if (last && x.t - last[last.length - 1].t < 1500) last.push(x); else groups.push([x]); }
  return groups.sort((a, b) => Math.min(...a.map((x) => x.i)) - Math.min(...b.map((x) => x.i))).flat().map((x) => x.id);
}

/**
 * The scenes of achievements (the lead of the first minutes, 2026-12-15): the first `max` get a card of their own; the later
 * ones are received silently - marked shown, they wait in the book with its «new» mark. Off under ?debug (src/game/debug.ts:
 * the walkthrough expects every scene); `__game.ach.limit(true)` turns it on.
 */
export const achScenes = { max: 2, on: true };

/**
 * Whether an achievement comes with no card ever (the audit of 2026-12-22: after the first task three windows in a row, two
 * of them about one thing): the first task's and the first part's - the part's own fanfare is the window - and «try again»
 * earned by the very answer that was the first task's (granted at one moment). They are in the book, with its «new» mark.
 */
export const isQuiet = (save: Pick<Save, 'achievements'>, id: AchievementId): boolean =>
  id === 'first_task' || id === 'first_shard' || (id === 'try_again' && save.achievements.try_again === save.achievements.first_task);

/** Whether the scene of the next achievement is shown (a card) or it comes silently into the book; a quiet one takes no place of the cards. */
export const hasScene = (save: Pick<Save, 'achievements' | 'achShown'>): boolean =>
  !achScenes.on || (save.achShown ?? []).filter((id) => !isQuiet(save, id as AchievementId)).length < achScenes.max;

/** Marks the scene of an achievement shown. */
export function markShown(save: Save, id: AchievementId) {
  const shown = (save.achShown ??= []);
  if (!shown.includes(id)) shown.push(id);
}

/**
 * Counts a day of play (R44): called at the first "Play" / "Continue" of a launch. A local date other than the last
 * counted one is a new day; the count never goes down, and a clock set back and forward again may count a day more
 * (allowed by the decision of 2026-11-15). Returns whether a new day was counted.
 */
export function noteDay(save: Pick<Save, 'days'>, now = Date.now()): boolean {
  const key = dayKey(new Date(now)), d = (save.days ??= { n: 0, last: '' });
  if (key === d.last) return false;
  d.n++;
  d.last = key;
  return true;
}
