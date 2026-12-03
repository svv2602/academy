/**
 * What the magic board pays besides its star (LEARN-32, the customer's word of 2026-11-30: «ребёнок пытается её
 * пропускать»): finds to choose from and a chalk picture.
 *
 * Finds: the card shows before the start which finds a session may earn (`offerKinds`, BOARD_OFFER kinds) - first
 * those a recipe she sees still lacks, the recipe of a potion she wants first (PLAY-48, ./potion-wish.ts), then the
 * recipe nearest to done, then the kinds of the open worlds she has
 * fewest of (`leastInStash`, src/game/stash.ts); never a special find (PLAY-41); a paid session played to its end lets her take one of them,
 * BOARD_GIVES of it into the stash (`giveFind`). The rare finds (the hub's star dust and gold feather), the garden's
 * fruits and the pieces of pictures are never offered.
 *
 * The picture: each paid session played to its end draws one stroke (`drawStroke`, `save.train.drawn`, an optional
 * field, no new version); STROKES strokes make a picture whole, which pays PICTURE_DUST star dust. A whole picture
 * stays on the slate until the next session starts the next one of PICTURES (after the last, the first again).
 *
 * Nothing of it depends on mistakes; a session closed half way pays nothing and draws nothing (LEARN-14).
 */
import type { Save } from '../core/save';
import { COLLECT_KINDS, isSet, tierOf, type CollectKind } from './collections';
import { haveFor, kindsOfRecipe, openWorlds, shownRecipes, type Recipe } from './cauldron';
import { STOCK_MAX, stock, type WorldPotionId } from './shop';
import { wishedPotions } from './potion-wish';
import { addToStash, leastInStash } from './stash';

/** How many kinds the card offers. */
export const BOARD_OFFER = 3;
/** How many of the kind taken go into the stash. */
export const BOARD_GIVES = 2;
/** Strokes in one picture. */
export const STROKES = 10;
/** The star dust a whole picture pays. */
export const PICTURE_DUST = 2;
/** The pictures of the slate, in turn. */
export const PICTURES = ['cat', 'tree', 'cauldron', 'rainbow'] as const;
export type Picture = (typeof PICTURES)[number];

/** A kind the board may offer: of an open world (never the hub's rare ones), one of a set, not a fruit of the garden, never a special find (PLAY-41). */
const offerable = (open: ReadonlySet<string>) => (k: CollectKind): boolean => {
  const d = COLLECT_KINDS[k] as { world: string; grown?: boolean };
  return d.world !== 'hub' && open.has(d.world) && isSet(k) && d.grown !== true && tierOf(k) !== 'special';
};

/**
 * The kinds the board offers now: first those the recipes she sees lack (not brewable, their potion not at STOCK_MAX),
 * the recipe with fewest finds missing first, in its order; then the kinds of the open worlds she has fewest of.
 */
export function offerKinds(s: Pick<Save, 'worlds' | 'stash' | 'supplies'>, n = BOARD_OFFER): CollectKind[] {
  const ok = offerable(openWorlds(s)), want = wishedPotions(s);
  // a potion she wants (PLAY-48, ./potion-wish.ts) goes before the rest: the finds of the step that waits for her
  const wished = (r: Recipe) => (want.includes(r.gives as WorldPotionId) ? 0 : 1);
  const lacking = shownRecipes(s)
    .filter((r) => stock(s as Save, r.gives) < STOCK_MAX)
    .map((r, i) => ({ i, w: wished(r), short: kindsOfRecipe(r).map((k) => ({ k, miss: (r.need[k] ?? 0) - haveFor(s, r, k) })).filter((x) => x.miss > 0) }))
    .filter((r) => r.short.length > 0)
    .sort((a, b) => a.w - b.w || a.short.reduce((t, x) => t + x.miss, 0) - b.short.reduce((t, x) => t + x.miss, 0) || a.i - b.i);
  const out: CollectKind[] = [];
  for (const r of lacking) for (const { k } of r.short) if (ok(k) && !out.includes(k)) out.push(k);
  if (out.length < n) {
    const rest = (Object.keys(COLLECT_KINDS) as CollectKind[]).filter((k) => ok(k) && !out.includes(k));
    out.push(...leastInStash(s, rest, n - out.length));
  }
  return out.slice(0, n);
}

/**
 * The dew drop of the Great Tree (PLAY-41, the customer's word of 2026-12-01): a day on which paid sessions played
 * DEW_TOPICS different skills pays one dew drop (src/game/collections.ts `dew`), no more than one a day. What was played
 * today is `save.train.topics` (an optional field, no new version, mended where read): the day, its skills, and whether
 * the drop was given.
 */
export const DEW_TOPICS = 3;
export interface Topics { day: string; skills: string[]; dew?: true }
type TrainOf = Pick<Save, 'train'>;
/** The topics of `day` (another day or a broken field - none). */
export function topicsOf(s: TrainOf, day: string): Topics {
  const t = s.train?.topics;
  return t && t.day === day && Array.isArray(t.skills) && t.skills.every((k) => typeof k === 'string') ? t : { day, skills: [] };
}
/** How many different skills paid sessions played on `day` (the dots of the board's card, no more than DEW_TOPICS). */
export const topicsToday = (s: TrainOf, day: string): number => Math.min(DEW_TOPICS, topicsOf(s, day).skills.length);
/**
 * A paid session of `skill` played to its end on `day` (after `trainReward` set the day's train): the skill counted
 * once; the third different one pays the day's dew drop into the stash. True - the drop was given now.
 */
export function noteTopic(s: TrainOf & Pick<Save, 'stash'>, skill: string, day: string): boolean {
  const t = s.train;
  if (!t) return false;
  const was = topicsOf(s, day), skills = was.skills.includes(skill) ? was.skills : [...was.skills, skill];
  const give = !was.dew && skills.length >= DEW_TOPICS;
  t.topics = { day, skills, ...(was.dew || give ? { dew: true as const } : {}) };
  if (give) addToStash(s, 'dew');
  return give;
}

/** The kind she took: BOARD_GIVES of it into the stash. */
export const giveFind = (s: Pick<Save, 'stash'>, kind: CollectKind): void => addToStash(s, kind, BOARD_GIVES);

/** The strokes drawn so far, of every picture. */
export const drawnOf = (s: Pick<Save, 'train'>): number => s.train?.drawn ?? 0;

/** The picture on the slate and how many of its strokes are drawn: a whole one stays until the next stroke. */
export function pictureOf(s: Pick<Save, 'train'>): { picture: Picture; strokes: number } {
  const d = drawnOf(s);
  if (d === 0) return { picture: PICTURES[0], strokes: 0 };
  return { picture: PICTURES[Math.floor((d - 1) / STROKES) % PICTURES.length], strokes: ((d - 1) % STROKES) + 1 };
}

/** One stroke more (a paid session played to its end); `whole` - it was the last of its picture: the star dust paid. */
export function drawStroke(s: Pick<Save, 'train' | 'stash'>): { whole: boolean } {
  const t = (s.train ??= { days: 0, last: '', paid: 0 });
  t.drawn = drawnOf(s) + 1;
  const whole = t.drawn % STROKES === 0;
  if (whole) addToStash(s, 'stardust', PICTURE_DUST);
  return { whole };
}
