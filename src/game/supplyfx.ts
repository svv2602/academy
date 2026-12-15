/**
 * The potions of the worlds in the game (src/game/supplies.ts holds their rules): the button of each drinks it, the time
 * of play runs their effects down, and the frame shows what acts - sparkles of its colour round her. What each opens is
 * its world's place (src/game/potion-place.ts).
 *
 * The objects here are the game's own: they stay through every change of world.
 */
import * as THREE from 'three';
import type { Game } from './context';
import { POTION_IDS, WORLD_POTION_IDS, stock, type PotionId, type WorldPotionId } from './shop';

/** The colour of the sparkles of a potion of a world while it acts (as its button, src/ui/supplies.ts). */
const WORLD_POTION_SPARK: Readonly<Record<WorldPotionId, string>> = { bubbles: '#9fe8ff', firefly: '#ffd166', light: '#ffc8f0', cloud: '#ffffff' };
import { drink, left, refusal, tick, type EffectId, type Refusal } from './supplies';
import { perform } from './hero-acts';

/** One button of the screen (src/ui/supplies.ts): how many she has, the seconds left of its effect, and whether a tap would drink it. */
export interface SupplyButton { id: PotionId; count: number; left: number; refusal: Refusal | null }

export interface Supplies {
  /** Drinks one `id` (a tap on its button): its effect, or why not. Stores the save. */
  drink(id: PotionId): { effect: EffectId } | { refused: Refusal };
  /** The buttons to show: the supplies she has or whose effect acts, in the order of POTION_IDS. */
  buttons(): SupplyButton[];
  /** The frame: the time runs while she can walk; the tuning, her size and the pictures follow what acts. */
  update(dt: number, time: number, canMove: boolean): void;
  /** What drinking said, for the screen: the cat's line of the effect. */
  onDrink(fn: (effect: EffectId) => void): void;
  /** Called at the end of every `update` with whether she can walk: the screen draws its buttons. */
  onFrame(fn: (canMove: boolean) => void): void;
}

const installed = new WeakMap<Game, Supplies>();
/** The potions of a game, once installed (src/main.ts); the loop updates them (src/game/loop.ts). */
export const suppliesOf = (g: Game): Supplies | undefined => installed.get(g);

/** The potions installed in the game (made once, inside the scope's `shared`, src/main.ts). */
export function installSupplies(g: Game): Supplies {
  const { save, hero, sparks } = g;
  const drinkers: ((e: EffectId) => void)[] = [];
  const frames: ((canMove: boolean) => void)[] = [];
  const since: Partial<Record<EffectId, number>> = {};
  const at = new THREE.Vector3();

  const api: Supplies = {
    drink(id) {
      const r = drink(save, id);
      if ('effect' in r) {
        g.persist();
        sparks.burst(g.above(hero.root.position, 1.2), '#c9a2ff', 26, 3);
        perform(['Drink']);    // she drinks it (the library's Consume, ./hero-acts.ts)
        for (const fn of drinkers) fn(r.effect);
      }
      return r;
    },
    buttons() {
      return POTION_IDS
        .map((id) => ({ id, count: stock(save, id), left: left(save, id), refusal: refusal(save, id) }))
        .filter((b) => b.count > 0 || b.left > 0);
    },
    update(dt, _time, canMove) {
      if (canMove && tick(save, dt).length) g.persist();
      const hp = hero.root.position;
      // a potion of a world (part C2 of the cauldron): sparkles of its colour round her while it acts; what it opens is
      // its world's place (src/game/potion-place.ts)
      for (const id of WORLD_POTION_IDS) {
        if (left(save, id) <= 0 || (since[id] = (since[id] ?? 0) + dt) < 0.3) continue;
        since[id] = 0;
        at.set(hp.x + (Math.random() - 0.5) * 0.8, hp.y + 0.3 + Math.random() * 1.2, hp.z + (Math.random() - 0.5) * 0.8);
        sparks.burst(at, WORLD_POTION_SPARK[id], 3, 0.6);
      }
      for (const fn of frames) fn(canMove);
    },
    onDrink(fn) { drinkers.push(fn); },
    onFrame(fn) { frames.push(fn); },
  };
  installed.set(g, api);
  return api;
}
