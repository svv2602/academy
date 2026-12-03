/**
 * The place of a world's potion (part C2b of the cauldron, the customer's word of 2026-11-28; README of
 * idea/proposal/cauldron-role-2026-11-28): one place a world, near where its potion is drunk, that only the potion
 * opens - the sea's bubble lifts her to the deep chest, the forest's fireflies light the burrow, the Sweet Land's
 * lightness carries her up to the lollipop on the cake, the sky's cloud lays a path to its hidden place. Taken once:
 * `ws.flags.potion_<world>`, and a point of the world (src/game/explore.ts `potion`: of the whole only, the half that
 * wakes the next arch is counted without it).
 *
 * The world makes its place (`createPotionPlace`) and calls its `update` from its own frame (WorldFrame.update); the
 * world draws it and its potion's effect itself, from what the place says: `acting()` - the potion acts now (the lift,
 * the light, the jump, the path), `near()` - she is within its reach. The place does what every world's place does:
 * - near it without the potion, and the potion can be brewed (its recipe shown): the cat once a visit - `potion_place`;
 * - near it with the potion acting: taken - the flag, the world's `open` (its picture, its find or stars), the save stored.
 * While WORLD_POTIONS is off (src/game/cauldron.ts) a place never opens and the cat says nothing: the world keeps it
 * as it was (a chest still shut, a burrow still dark).
 */
import * as THREE from 'three';
import type { Game } from './context';
import { WORLD_POTIONS, shownRecipes } from './cauldron';
import { WORLD_OF_POTION, type WorldPotionId } from './shop';
import { left } from './supplies';
import { placeFlag, wishPlace } from './potion-wish';

export interface PotionPlaceDef {
  /** The world's potion: WORLD_OF_POTION[potion] is the world played. */
  readonly potion: WorldPotionId;
  /** Where it is (the ground at x, z; y for a place up high - the lollipop on the cake, the chest deep down). */
  readonly at: THREE.Vector3;
  /** m: how near she must be to take it (in x and z; with `high`, in height too). */
  readonly r: number;
  /** m: up and down she must be within this of `at.y` too (a place she is lifted or jumps to); absent - x and z only. */
  readonly high?: number;
  /**
   * m: the reach of its foot, in x and z only - a place up high or at the end of a way is looked at from below: the cat's
   * word without the potion, and `around()` (the world starts its effect there: the bubble, the jump, the path). Absent - `r`.
   */
  readonly hint?: number;
  /** The place taken now (not on a reload of a taken place): the world's picture of it and what it gives. */
  open(): void;
}

export interface PotionPlace {
  /** From the world's frame: the cat's word near it, and the place taken with the potion acting. */
  update(dt: number, canMove: boolean): void;
  /** Taken (in this save, ever). */
  taken(): boolean;
  /** The potion acts now - the world shows its effect (only while the places are on). */
  acting(): boolean;
  /** She is within its reach now (taken there). */
  near(): boolean;
  /** She is at its foot (PotionPlaceDef.hint, x and z only): the cat's word, the world's effect. */
  around(): boolean;
  /** Where it is (the sparkles of the walkthrough lead there; ?debug). */
  readonly at: THREE.Vector3;
}

// The flag of a world's place taken (also its point in src/game/explore.ts) and of its place wished (PLAY-48): ./potion-wish.ts
export { placeFlag } from './potion-wish';

/** The places of the world played, by world (?debug `__game.potions.place(world)`): the last one made. */
export const potionPlaces = new Map<string, PotionPlace>();

export function createPotionPlace(g: Pick<Game, 'save' | 'ws' | 'worldId' | 'hero' | 'speech' | 'persist' | 'busy' | 'started'>, def: PotionPlaceDef): PotionPlace {
  const world = g.worldId, flag = placeFlag(world);
  if (WORLD_OF_POTION[def.potion] !== world) throw new Error(`the potion ${def.potion} opens a place of ${WORLD_OF_POTION[def.potion]}, not of ${world}`);
  // the cat's word near it: once a visit. Told only when the word has started (VOICE-17: it waits for a quiet moment).
  // It is a word of the place, not of a moment: it waits as long as she is at its foot, however long that is, and leaves
  // the queue when she walks away or drinks the potion (`still`); the next time she is around it is asked for again.
  // With a life of seconds instead it outlived her visit: she came by and went on before a quiet moment came, and the
  // word waited on away from the place - to expire there, or to be said there (the forest and the Sweet Land,
  // 2026-12-02). `asked` - it waits now
  let told = false, asked = false;
  const near = () => {
    const p = g.hero.root.position;
    return Math.hypot(p.x - def.at.x, p.z - def.at.z) <= def.r && (def.high === undefined || Math.abs(p.y - def.at.y) <= def.high);
  };
  const around = () => { const p = g.hero.root.position; return Math.hypot(p.x - def.at.x, p.z - def.at.z) <= (def.hint ?? def.r); };
  const taken = () => g.ws.flags[flag] === true;
  const acting = () => WORLD_POTIONS.on && left(g.save, def.potion) > 0;
  const place: PotionPlace = {
    at: def.at,
    taken, acting, near, around,
    update(_dt, canMove) {
      if (!WORLD_POTIONS.on || taken() || !canMove || g.busy || !g.started()) return;
      if (acting()) {
        if (!near()) return;
        g.ws.flags[flag] = true;
        def.open();
        g.persist();
        return;
      }
      if (!around()) return;
      if (!told && !asked && shownRecipes(g.save).some((r) => r.gives === def.potion)) {
        asked = true;
        // said, the place is wished (./potion-wish.ts): the cauldron, its recipe of the day and the board take its potion first
        g.speech.later('potion_place', 5000, { life: Infinity, still: () => around() && !acting() && !taken(), then: (said) => { told = said; asked = false; if (said) { wishPlace(g.ws, world); g.persist(); } } });
      }
    },
  };
  potionPlaces.set(world, place);
  return place;
}
