/**
 * The amulet «Колесо року» (WORLD-31 step 3, docs/worlds/seasons.md part 1; the customer's «да, передавай 5d» and his
 * choice «а)» of 2026-12-11: only after the fifth world). It is given at the Tree once the final chapter is played (the hub's scene: src/worlds/hub/amulet-gift.ts)
 * (the Tree in bloom, ./bloom.ts): `save.amulet`. From then on four stones light round every arch of a world in the hub -
 * snowflake, bud, sun, leaf. The real season is lit by default (nothing to choose); a tap on another stone chooses the
 * season that world is entered in (`chooseSeason`); the next entry of it takes the choice (./season.ts placeSeason) and the
 * choice is gone. A stone of a season the world is not made for yet is dark and takes no tap (./season.ts READY). The hub
 * and «Своя галявина» stay in the real season always: the garden and the calendar are not touched.
 *
 * Its look on her is the wardrobe's (src/game/hero.ts wearAmulet, the stones lit - the seasons made in some world).
 * Nothing is taken away: the amulet stays once given; the parent's «Завжди літо» rules the real season only.
 */
import type { Save } from '../core/save';
import { bloomed } from './bloom';
import { READY, SEASONS, type Season } from './season';

/** The places that never take a chosen season: the hub and «Своя галявина» (the garden, the calendar). */
export const ALWAYS_REAL: readonly string[] = ['hub', 'glade'];

/** Whether she has the amulet. */
export const hasAmulet = (save: Pick<Save, 'amulet'>): boolean => save.amulet === true;
/** Whether it is to be given now: the Tree has bloomed (the final chapter played), and it is not given yet. */
export const amuletDue = (save: Pick<Save, 'amulet' | 'worlds'>): boolean => !hasAmulet(save) && bloomed(save);

/** Whether the stone of `season` at the arch of `world` is lit: the summer always, another season once the world is made for it. */
export const stoneLit = (world: string, season: Season): boolean => season === 'summer' || (READY[world]?.includes(season) ?? false);

/** The stones lit on her medallion: the seasons made in some world (the summer always), in the order of SEASONS. */
export function medallionLit(): Season[] {
  return SEASONS.filter((s) => s === 'summer' || Object.entries(READY).some(([w, list]) => !ALWAYS_REAL.includes(w) && list.includes(s)));
}

/** The season chosen at an arch, for the next entry of its world only. */
export const amuletState: { world: string | null; season: Season | null } = { world: null, season: null };

/** Chooses `season` for the next entry of `world` (a tap on its stone). False - not hers, or a dark stone, or the hub's. */
export function chooseSeason(save: Pick<Save, 'amulet'>, world: string, season: Season): boolean {
  if (!hasAmulet(save) || ALWAYS_REAL.includes(world) || !stoneLit(world, season)) return false;
  amuletState.world = world; amuletState.season = season;
  return true;
}
/** The season chosen for `world`, if any (read, kept). */
export const chosenFor = (world: string): Season | null => (amuletState.world === world ? amuletState.season : null);
/** Forgets the choice (the world was entered, or she walked off). */
export function forgetChoice(): void { amuletState.world = null; amuletState.season = null; }
