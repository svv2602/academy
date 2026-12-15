/**
 * The garden by the Tree (part C3 of the cauldron, the customer's word of 2026-11-28 «да, берём сад в этом виде»; plan
 * idea/proposal/cauldron-role-2026-11-28/plan-P6.md C3): a bed a world by the roots of the Great Tree, shown once its
 * world is open. Its first seed comes from that world - the first trade or potion given to one of its residents, or,
 * in a world with no trades, its find of the day picked; after that the bed sows itself. Planted one day, a sprout the
 * next, ripe the day after: GARDEN_FRUITS fruits of its world, picked one by one into the stash (a find of that world:
 * a pet's treat, a resident's gift for a fruit; since 2026-12-15 the cauldron does not take it). Never wilts, nothing is lost on a day missed - the fruits wait. All picked, it sows
 * itself again that day. Simply plant, wait, pick: no task, no care.
 *
 * Stored: `save.garden[<world>] = { planted, picked }` - the day it was sown (YYYY-MM-DD), the fruits picked of this
 * sowing. An optional field: absent - no bed sown yet.
 */
import type { Save } from '../core/save';
import { dayNumber } from './daily-find';
import { addToStash } from './stash';
import type { CollectKind } from './collections';

/** The beds, in the order of the worlds; each grows the fruit of its world. */
export const GARDEN_BEDS: readonly { readonly world: string; readonly fruit: CollectKind }[] = [
  { world: 'fairy', fruit: 'fairyflower' },
  { world: 'forest', fruit: 'wildberry' },
  { world: 'sea', fruit: 'seaberry' },
  { world: 'sweet', fruit: 'sugarflower' },
  { world: 'sky', fruit: 'cloudpeach' },
];
/** The fruits of a ripe bed. */
export const GARDEN_FRUITS = 5;

export interface Bed { planted: string; picked: number }
/** Where a bed stands: not sown, a seed (the day sown), a sprout (the next), ripe (two days on and after). */
export type BedStage = 'none' | 'seed' | 'sprout' | 'ripe';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const bedOf = (s: Pick<Save, 'garden'>, world: string): Bed | null => {
  const b = s.garden?.[world];
  return b && typeof b.planted === 'string' && DAY.test(b.planted) ? b : null;
};

/** A bed's stage on `day`. */
export function stageOf(s: Pick<Save, 'garden'>, world: string, day: string): BedStage {
  const b = bedOf(s, world);
  if (!b) return 'none';
  const n = dayNumber(day) - dayNumber(b.planted);
  return n >= 2 ? 'ripe' : n === 1 ? 'sprout' : 'seed';
}

/** The fruits on a ripe bed now (none before). */
export function fruitsLeft(s: Pick<Save, 'garden'>, world: string, day: string): number {
  const b = bedOf(s, world);
  return b && stageOf(s, world, day) === 'ripe' ? Math.max(0, GARDEN_FRUITS - b.picked) : 0;
}

/** The beds shown: those of the open worlds. */
export const shownBeds = (s: Pick<Save, 'worlds'>) => GARDEN_BEDS.filter((b) => s.worlds?.[b.world] !== undefined);

/** The first seed of a world's bed (a resident's gift, or its find of the day): sown `day`; true - sown now. Once. */
export function sowFirst(s: Pick<Save, 'garden' | 'worlds'>, world: string, day: string): boolean {
  if (!GARDEN_BEDS.some((b) => b.world === world) || bedOf(s, world) || s.worlds?.[world] === undefined) return false;
  (s.garden ??= {})[world] = { planted: day, picked: 0 };
  return true;
}

/**
 * One fruit picked from a ripe bed into the stash. Returns 'picked', 'all' (the last one: the bed sows itself again
 * today) or null (nothing to pick).
 */
export function pick(s: Pick<Save, 'garden' | 'stash'>, world: string, day: string): 'picked' | 'all' | null {
  const b = bedOf(s, world), bed = GARDEN_BEDS.find((x) => x.world === world);
  if (!b || !bed || fruitsLeft(s, world, day) === 0) return null;
  addToStash(s, bed.fruit);
  b.picked += 1;
  if (b.picked < GARDEN_FRUITS) return 'picked';
  s.garden![world] = { planted: day, picked: 0 };
  return 'all';
}

/** Some bed ripe with fruits on it: the cat's word as she comes into the hub. */
export const anyRipe = (s: Pick<Save, 'garden' | 'worlds'>, day: string): boolean => shownBeds(s).some((b) => fruitsLeft(s, b.world, day) > 0);
