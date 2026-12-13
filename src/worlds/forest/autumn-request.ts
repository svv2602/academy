/**
 * Shustrik's request of the autumn, «Жолуді» (WORLD-31 step 7, docs/worlds/seasons.md «Просьбы жителей»): once his chain
 * is done, in the forest's autumn, acorns have fallen under the Oak and he has put them in boxes of ten - how many are
 * there in all? The harvest's show (src/game/worldtasks/harvest.ts) with the forest's look: boxes of ten acorns for the
 * tens, acorns lying loose for the ones, a task of «Лічба» to level 8 (sweet's «Обжинки» goes as high: the lead's word of
 * 2026-12-12, her tasks too easy - the tens are the bridge to the numbers to a hundred). It lies before him on free
 * ground, found the way Yasen's glades are (./spring-request.ts `gladesPlace`), its undergrowth cleared when the world is
 * built. Solved, the dialogue gives the stars and the sticker of the map of the year (src/game/dialogue.ts `SeasonAsk`),
 * and his stash - boxes stacked by his foot - stands from the next entry (./season-pack.ts `STASH`).
 */
import type { Game } from '../../game/context';
import type { SeasonAsk } from '../../game/dialogue';
import { season, seasonAsked } from '../../game/season';
import { seasonsHere } from '../../game/season-pack';
import type { WorldScope } from '../../game/scope';
import type { TaskHooks, TaskResult } from '../../game/taskviews/panel';
import type { Npc } from '../../game/world';
import type { WorldTaskShow } from '../../game/worldtasks/core';
import { generateHarvest, showHarvestInWorld, type HarvestLook } from '../../game/worldtasks/harvest';
import type { SpokenKey } from '../../ui/strings';
import { acornBoxGeometry, acornLyingGeometry } from './season-pack';
import { gladesPlace } from './spring-request';
import { OFFER_R, OWLET_HEAP } from './owlet-hide';
import type { GladesPlace } from '../../game/worldtasks/glades';

/** The sticker's key of the forest's autumn. */
export const AUTUMN_KEY = 'forest:autumn';
/** Shustrik's first hint: count the boxes by tens (his line, in his voice). */
export const ACORNS_HINT = 'forest_acorns_hint_1' as SpokenKey;
/** The highest level of «Лічба» the request plays. */
export const AUTUMN_TOP = 8;
/** m round the middle of the boxes where no plant of the undergrowth grows in the autumn. */
export const ACORNS_CLEAR = 3.8;

/**
 * The forest's look of the harvest: a box of ten acorns 0.5 m across (0.6 m scaled, under the 0.74 m between the tens),
 * its acorns' caps 0.16 m up; an acorn lying, 0.15 m across (under the ones' 0.25 m).
 */
export const ACORNS_LOOK: HarvestLook = { ten: acornBoxGeometry, one: () => acornLyingGeometry(), tenSize: 1.2, oneSize: [1, 1, 1], tenTop: 0.25, thing: '🌰' };

/** m from Shustrik where the middle of the boxes may lie, nearest first. */
export const ACORNS_AT = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14] as const;
/**
 * Where the boxes lie before Shustrik: the glades' way of finding free ground before a resident, and no trunk on the
 * camera's way to them, a crown's reach round (the grove is thick: the camera stood in a crown 2.2 m from its trunk, its
 * leaves before the cards - the pass of 2026-12-13), and away from the owlet's heap: by it the owlet calls her to play
 * (./owlet-play.ts, OFFER_R), its word over Shustrik's thanks. The camera's way keeps `ACORNS_EDGE` inside the map's
 * circle: 11 m out it stood on the rim, a third of the frame the dark past it (the pass of 2026-12-13); in the grove's
 * trees the first free place so is 14 m before him, toward the middle of the map.
 */
export const ACORNS_EDGE = 12;
export const acornsPlace = (n: Parameters<typeof gladesPlace>[0]): GladesPlace => gladesPlace(n, { at: ACORNS_AT, view: [1.5, 5.5], crown: 3, round: true, edge: ACORNS_EDGE,
  avoid: [{ x: OWLET_HEAP.x, z: OWLET_HEAP.z, r: OFFER_R + 1.5 }] });

/**
 * The task's hooks of `speaker` with his first hint his own, in his voice (the pack's cast, recorded so): a task's hint is
 * the cat's otherwise (src/game/context.ts `hooksFor`); muted, as every hint.
 */
export function acornsHooks(g: Pick<Game, 'hooksFor' | 'speech'>, speaker: string): TaskHooks {
  const h = g.hooksFor(speaker);
  return { ...h, hint: (key) => (key === ACORNS_HINT && !g.speech.muted() ? g.speech.line(key, 'task', 0, speaker) : h.hint(key)) };
}

/** `at` - where the boxes lie, found once when the world was built (its undergrowth cleared there); none - found at the talk. */
export function createAutumnRequest(g: Game, scope: WorldScope, play: (show: WorldTaskShow) => Promise<TaskResult>, at?: GladesPlace | null): SeasonAsk {
  const run = (n: Npc, level: number): Promise<TaskResult> => {
    const spec = generateHarvest(level, g.rng, { ask: 'shustrik_acorns_ask' as SpokenKey, tens: ACORNS_HINT, together: 'h2_tens' }, ACORNS_LOOK);
    return play(showHarvestInWorld(g.scene, spec, at ?? acornsPlace(n), acornsHooks(g, n.def.emoji),
      { groundY: g.groundY, reach: g.touch ? 80 : 56, scope, upright: (g.camera?.aspect ?? 1) < 1, look: ACORNS_LOOK }));
  };
  return {
    key: AUTUMN_KEY,
    // under ?debug only once a pass set the season (`seasonAsked`, src/game/CLAUDE.md «Просьба сезона»)
    on: () => season.now === 'autumn' && seasonsHere() && seasonAsked(),
    task: { skill: 'count', inWorld: () => true, run },
    top: AUTUMN_TOP,
    // no `ask`: the task's own question asks it (said once, not twice)
    thanks: 'shustrik_acorns_thanks',
  };
}
